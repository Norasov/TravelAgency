using TravelAgency.Application.Common;
using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Guesthouses;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Guesthouses;

/// <summary>Условия для гостевых домов: видимость в каталоге (ФТ-11.4, ФТ-11.6, ФТ-13.1).</summary>
public static class GuesthouseRules
{
    public static readonly Expression<Func<Guesthouse, bool>> PubliclyVisible = g =>
        g.IsActive && g.ModerationStatus == ModerationStatus.Approved &&
        g.Partner!.Status == PartnerStatus.Approved && g.Destination!.IsActive;

    public const int MaxNights = 30;
    public const int CalendarDays = 60;
    public const int MaxCalendarDays = 120;
}

/// <summary>
/// Гостевые дома (12.5): каталог без входа, карточка со свободными комнатами, дома и комнаты партнёра,
/// модерация Admin, календарь загрузки и закрытие дат. Партнёр видит и меняет только свои объекты (ФТ-11.3).
/// </summary>
public class GuesthouseService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IBookingAccess access,
    IPhoneNumberService phones,
    IDateTimeProvider clock,
    IOptions<LocalizationOptions> localization,
    ICurrencyService currencies,
    ILogger<GuesthouseService> logger) : IGuesthouseService
{
    private const string NotFound = "Гостевой дом не найден";
    private const string RoomNotFound = "Комната не найдена";

    public async Task<PagedResponse<PendingModerationItemDto>> GetPendingAsync(PagedFilter filter, CancellationToken ct)
    {
        var query = db.Guesthouses.AsNoTracking().Where(g => g.ModerationStatus == ModerationStatus.Pending);
        var total = await query.CountAsync(ct);
        var en = AppLanguage.IsEnglish;
        var tg = AppLanguage.IsTajik;
        var items = await query.OrderBy(g => g.CreatedAt).ThenBy(g => g.Id).Page(filter)
            .Select(g => new PendingModerationItemDto
            {
                Id = g.Id,
                Title = tg && g.NameTg != null ? g.NameTg : en && g.NameEn != null ? g.NameEn : g.Name,
                PartnerName = g.Partner!.CompanyName,
                DestinationName = tg && g.Destination!.NameTg != null ? g.Destination.NameTg : en && g.Destination!.NameEn != null ? g.Destination.NameEn : g.Destination!.Name,
                CreatedAt = g.CreatedAt
            }).ToListAsync(ct);
        return PagedResponse<PendingModerationItemDto>.Create(items, total, filter);
    }

    public async Task<PagedResponse<GuesthouseListItemDto>> GetCatalogAsync(GuesthouseFilter filter, CancellationToken ct)
    {
        var datesError = CheckDates(filter.CheckIn, filter.CheckOut, allowPast: false);
        if (datesError is not null)
        {
            return PagedResponse<GuesthouseListItemDto>.Invalid(datesError);
        }
        if (filter.OnlyAvailable == true && filter.CheckIn is null)
        {
            return PagedResponse<GuesthouseListItemDto>.Invalid("Для фильтра «только свободные» укажите даты заезда и выезда");
        }

        var hasDates = filter.CheckIn.HasValue;
        var checkIn = filter.CheckIn ?? default;
        var checkOut = filter.CheckOut ?? default;
        var guests = filter.Guests;
        var priceFrom = filter.PriceFrom;
        var priceTo = filter.PriceTo;
        var onlyAvailable = filter.OnlyAvailable == true;

        // Подходящая комната: активна, цена в диапазоне, хватает мест для гостей в свободных комнатах.
        Expression<Func<GuesthouseRoom, bool>> fits = r => r.IsActive &&
            (!priceFrom.HasValue || r.PricePerNight >= priceFrom) &&
            (!priceTo.HasValue || r.PricePerNight <= priceTo) &&
            (!guests.HasValue || r.Capacity * (r.Quantity - (hasDates
                ? r.Nights.Where(n => n.Date >= checkIn && n.Date < checkOut).Max(n => (int?)(n.BookedCount + n.BlockedCount)) ?? 0
                : 0)) >= guests) &&
            (!onlyAvailable || r.Quantity - (r.Nights.Where(n => n.Date >= checkIn && n.Date < checkOut)
                .Max(n => (int?)(n.BookedCount + n.BlockedCount)) ?? 0) > 0);

        var query = db.Guesthouses.AsNoTracking()
            .Where(GuesthouseRules.PubliclyVisible)
            .WhereIf(filter.DestinationId.HasValue, g => g.DestinationId == filter.DestinationId)
            .WhereIf(filter.Breakfast.HasValue, g => g.BreakfastIncluded == filter.Breakfast)
            .Where(g => g.Rooms.AsQueryable().Any(fits));

        var total = await query.CountAsync(ct);
        var en = AppLanguage.IsEnglish;
        var tg = AppLanguage.IsTajik;
        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "name" => query.OrderByDir(g => tg && g.NameTg != null ? g.NameTg : en && g.NameEn != null ? g.NameEn : g.Name, filter.SortDesc),
            "date" => query.OrderByDescending(g => g.CreatedAt),
            "popularity" => query.OrderByDescending(g => db.GuesthouseBookings.Count(b =>
                b.Room!.GuesthouseId == g.Id && b.Status != BookingStatus.Cancelled && b.Status != BookingStatus.Expired)),
            _ => query.OrderByDir(g => g.Rooms.AsQueryable().Where(fits).Min(r => (decimal?)r.PricePerNight), filter.SortDesc)
        };

        var items = await ordered.ThenBy(g => g.Id).Page(filter)
            .Select(g => new GuesthouseListItemDto
            {
                Id = g.Id,
                AltitudeMeters = g.AltitudeMeters ?? g.Destination!.AltitudeMeters,
                Name = tg && g.NameTg != null ? g.NameTg : en && g.NameEn != null ? g.NameEn : g.Name,
                DestinationId = g.DestinationId,
                DestinationName = tg && g.Destination!.NameTg != null ? g.Destination.NameTg : en && g.Destination!.NameEn != null ? g.Destination.NameEn : g.Destination!.Name,
                ImageUrl = g.ImageUrl,
                BreakfastIncluded = g.BreakfastIncluded,
                PriceFrom = g.Rooms.AsQueryable().Where(fits).Min(r => (decimal?)r.PricePerNight),
                FreeRooms = hasDates
                    ? g.Rooms.Where(r => r.IsActive).Sum(r => r.Quantity -
                        (r.Nights.Where(n => n.Date >= checkIn && n.Date < checkOut).Max(n => (int?)(n.BookedCount + n.BlockedCount)) ?? 0))
                    : null
            })
            .ToListAsync(ct);
        var pricer = await currencies.GetPricerAsync(ct);
        items.ForEach(i => i.ApproxPrices = pricer.For(i.PriceFrom));
        return PagedResponse<GuesthouseListItemDto>.Create(items, total, filter);
    }

    /// <summary>ФТ-13.3: карточка. Телефон — только сотруднику, хозяину и клиенту с оплаченной бронью в этом доме.</summary>
    public async Task<GenericResponse<GuesthouseDto>> GetByIdAsync(Guid id, DateOnly? checkIn, DateOnly? checkOut, CancellationToken ct)
    {
        var datesError = CheckDates(checkIn, checkOut, allowPast: true);
        if (datesError is not null)
        {
            return GenericResponse<GuesthouseDto>.Fail(datesError);
        }

        var visible = GuesthouseRules.PubliclyVisible;
        var en = AppLanguage.IsEnglish;
        var tg = AppLanguage.IsTajik;
        var house = await db.Guesthouses.AsNoTracking()
            .Where(g => g.Id == id)
            .Select(g => new
            {
                Dto = new GuesthouseDto
                {
                    AltitudeMeters = g.AltitudeMeters,
                    DestinationAltitudeMeters = g.Destination!.AltitudeMeters,
                    Id = g.Id,
                    PartnerId = g.PartnerId,
                    PartnerName = g.Partner!.CompanyName,
                    DestinationId = g.DestinationId,
                    DestinationName = tg && g.Destination!.NameTg != null ? g.Destination.NameTg : en && g.Destination!.NameEn != null ? g.Destination.NameEn : g.Destination!.Name,
                    // ФТ-14.2: при en — английский текст, если перевод есть; *En — исходные поля для правки хозяином.
                    Name = tg && g.NameTg != null ? g.NameTg : en && g.NameEn != null ? g.NameEn : g.Name,
                    NameEn = g.NameEn,
                    NameTg = g.NameTg,
                    Description = tg && g.DescriptionTg != null ? g.DescriptionTg : en && g.DescriptionEn != null ? g.DescriptionEn : g.Description,
                    DescriptionEn = g.DescriptionEn,
                    DescriptionTg = g.DescriptionTg,
                    Address = g.Address,
                    Latitude = g.Latitude,
                    Longitude = g.Longitude,
                    Phone = g.Phone ?? g.Partner.Phone,
                    ImageUrl = g.ImageUrl,
                    BreakfastIncluded = g.BreakfastIncluded,
                    IsActive = g.IsActive,
                    ModerationStatus = g.ModerationStatus
                },
                Visible = db.Guesthouses.Where(x => x.Id == g.Id).Any(visible)
            })
            .FirstOrDefaultAsync(ct);
        if (house is null || (!house.Visible && !CanManage(house.Dto.PartnerId)))
        {
            return GenericResponse<GuesthouseDto>.NotFound(NotFound);
        }

        var dto = house.Dto;
        dto.CheckIn = checkIn;
        dto.Photos = await PhotoGallery.LoadAsync(db, PhotoOwnerType.Guesthouse, id, dto.ImageUrl, ct);
        dto.CheckOut = checkOut;
        var manage = CanManage(dto.PartnerId);
        dto.Rooms = await RoomsQuery(id, checkIn, checkOut)
            .Where(r => manage || r.IsActive)
            .OrderBy(r => r.PricePerNight).ThenBy(r => r.Name)
            .ToListAsync(ct);
        dto.PriceFrom = dto.Rooms.Where(r => r.IsActive).Select(r => (decimal?)r.PricePerNight).Min();
        var pricer = await currencies.GetPricerAsync(ct);
        dto.ApproxPrices = pricer.For(dto.PriceFrom);
        dto.Rooms.ForEach(r => r.ApproxPrices = pricer.For(r.PricePerNight));

        if (!manage && !await HasPaidBookingAsync(id, ct))
        {
            dto.Phone = null;
        }
        else if (dto.Phone is not null)
        {
            dto.Phone = phones.Format(dto.Phone);
        }
        return GenericResponse<GuesthouseDto>.Ok(dto);
    }

    /// <summary>ФТ-13.1: дом добавляет одобренный партнёр типа GuesthouseOwner; в каталог — после одобрения Admin.</summary>
    public async Task<GenericResponse<GuesthouseDto>> CreateAsync(CreateGuesthouseDto dto, CancellationToken ct)
    {
        if (currentUser.PartnerId is not { } partnerId ||
            !await db.Partners.AnyAsync(p => p.Id == partnerId && p.Type == PartnerType.GuesthouseOwner, ct))
        {
            return GenericResponse<GuesthouseDto>.Fail("Гостевые дома добавляет партнёр типа GuesthouseOwner", 403);
        }
        var (phone, error) = await ValidateAsync(dto, ct);
        if (error is not null)
        {
            return GenericResponse<GuesthouseDto>.Fail(error);
        }

        var house = new Guesthouse
        {
            Id = Guid.NewGuid(),
            PartnerId = partnerId,
            ModerationStatus = ModerationStatus.Pending,
            CreatedAt = clock.UtcNow
        };
        Apply(house, dto, phone);
        if (dto.PhotoUrls is not null) house.ImageUrl = await PhotoGallery.ReplaceAsync(db, PhotoOwnerType.Guesthouse, house.Id, dto.PhotoUrls, ct);
        db.Guesthouses.Add(house);
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Гостевой дом {GuesthouseId} партнёра {PartnerId} создан и отправлен на модерацию", house.Id, partnerId);
        return GenericResponse<GuesthouseDto>.Created((await GetByIdAsync(house.Id, null, null, ct)).Data!,
            "Гостевой дом создан и отправлен на модерацию");
    }

    public async Task<GenericResponse<GuesthouseDto>> UpdateAsync(Guid id, UpdateGuesthouseDto dto, CancellationToken ct)
    {
        var house = await db.Guesthouses.FirstOrDefaultAsync(g => g.Id == id, ct);
        if (house is null || !IsOwner(house.PartnerId))
        {
            return GenericResponse<GuesthouseDto>.NotFound(NotFound);
        }
        var (phone, error) = await ValidateAsync(dto, ct);
        if (error is not null)
        {
            return GenericResponse<GuesthouseDto>.Fail(error);
        }

        Apply(house, dto, phone);
        if (dto.PhotoUrls is not null) house.ImageUrl = await PhotoGallery.ReplaceAsync(db, PhotoOwnerType.Guesthouse, house.Id, dto.PhotoUrls, ct);
        if (house.ModerationStatus == ModerationStatus.Rejected)
        {
            // Как у туров (DECISIONS п. 55): исправленный дом снова уходит на модерацию.
            house.ModerationStatus = ModerationStatus.Pending;
            house.ModerationComment = null;
        }
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Гостевой дом {GuesthouseId} изменён", id);
        return GenericResponse<GuesthouseDto>.Ok((await GetByIdAsync(id, null, null, ct)).Data!, "Гостевой дом изменён");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var house = await db.Guesthouses.FirstOrDefaultAsync(g => g.Id == id, ct);
        if (house is null || !IsOwner(house.PartnerId))
        {
            return GenericResponse.Fail(NotFound, 404);
        }
        if (await db.GuesthouseBookings.AnyAsync(b => b.Room!.GuesthouseId == id, ct))
        {
            return GenericResponse.Fail("По дому есть брони — удалить нельзя, сделайте его неактивным (IsActive = false)", 409);
        }
        db.Guesthouses.Remove(house);
        await PhotoGallery.RemoveAllAsync(db, PhotoOwnerType.Guesthouse, house.Id, ct);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Гостевой дом {GuesthouseId} удалён", id);
        return GenericResponse.Done("Гостевой дом удалён");
    }

    public async Task<GenericResponse<GuesthouseDto>> ModerateAsync(Guid id, ModerationDto dto, CancellationToken ct)
    {
        if (dto.Status == ModerationStatus.Pending)
        {
            return GenericResponse<GuesthouseDto>.Fail("Решение модерации — Approved или Rejected");
        }
        if (dto.Status == ModerationStatus.Rejected && string.IsNullOrWhiteSpace(dto.Comment))
        {
            return GenericResponse<GuesthouseDto>.Fail("Укажите причину отклонения");
        }
        var house = await db.Guesthouses.FirstOrDefaultAsync(g => g.Id == id, ct);
        if (house is null)
        {
            return GenericResponse<GuesthouseDto>.NotFound(NotFound);
        }
        house.ModerationStatus = dto.Status;
        house.ModerationComment = dto.Status == ModerationStatus.Rejected ? dto.Comment!.Trim() : null;
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Модерация гостевого дома {GuesthouseId}: {Status}", id, dto.Status);
        return GenericResponse<GuesthouseDto>.Ok((await GetByIdAsync(id, null, null, ct)).Data!,
            dto.Status == ModerationStatus.Approved ? "Гостевой дом одобрен и опубликован" : "Гостевой дом отклонён");
    }

    public async Task<GenericResponse<List<PartnerGuesthouseDto>>> GetMyAsync(CancellationToken ct)
    {
        if (currentUser.PartnerId is not { } partnerId)
        {
            return GenericResponse<List<PartnerGuesthouseDto>>.Fail("Доступно только партнёру", 403);
        }
        var items = await db.Guesthouses.AsNoTracking()
            .Where(g => g.PartnerId == partnerId)
            .OrderBy(g => g.Name)
            .Select(g => new PartnerGuesthouseDto
            {
                Id = g.Id,
                Name = g.Name,
                DestinationName = g.Destination!.Name,
                IsActive = g.IsActive,
                ModerationStatus = g.ModerationStatus,
                ModerationComment = g.ModerationComment,
                RoomTypesCount = g.Rooms.Count,
                RoomsTotal = g.Rooms.Sum(r => r.Quantity)
            })
            .ToListAsync(ct);
        return GenericResponse<List<PartnerGuesthouseDto>>.Ok(items);
    }

    public async Task<GenericResponse<GuesthouseRoomDto>> AddRoomAsync(Guid guesthouseId, CreateRoomDto dto, CancellationToken ct)
    {
        var partnerId = await db.Guesthouses.Where(g => g.Id == guesthouseId).Select(g => (Guid?)g.PartnerId).FirstOrDefaultAsync(ct);
        if (partnerId is null || !IsOwner(partnerId))
        {
            return GenericResponse<GuesthouseRoomDto>.NotFound(NotFound);
        }
        var room = new GuesthouseRoom { Id = Guid.NewGuid(), GuesthouseId = guesthouseId };
        Apply(room, dto);
        db.GuesthouseRooms.Add(room);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Комната {RoomId} добавлена в дом {GuesthouseId}", room.Id, guesthouseId);
        return GenericResponse<GuesthouseRoomDto>.Created(await RoomsQuery(guesthouseId, null, null).FirstAsync(r => r.Id == room.Id, ct),
            "Комната добавлена");
    }

    /// <summary>Quantity нельзя сделать меньше уже занятых и закрытых комнат на любую будущую ночь — 409.</summary>
    public async Task<GenericResponse<GuesthouseRoomDto>> UpdateRoomAsync(Guid guesthouseId, Guid roomId, UpdateRoomDto dto, CancellationToken ct)
    {
        var room = await db.GuesthouseRooms.Include(r => r.Guesthouse)
            .FirstOrDefaultAsync(r => r.Id == roomId && r.GuesthouseId == guesthouseId, ct);
        if (room is null || !IsOwner(room.Guesthouse!.PartnerId))
        {
            return GenericResponse<GuesthouseRoomDto>.NotFound(RoomNotFound);
        }
        var today = clock.Today;
        var used = await db.RoomNights.Where(n => n.RoomId == roomId && n.Date >= today)
            .MaxAsync(n => (int?)(n.BookedCount + n.BlockedCount), ct) ?? 0;
        if (dto.Quantity < used)
        {
            return GenericResponse<GuesthouseRoomDto>.Conflict($"Нельзя уменьшить число комнат ниже занятых и закрытых на будущие даты ({used})");
        }
        Apply(room, dto);
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Комната {RoomId} изменена", roomId);
        return GenericResponse<GuesthouseRoomDto>.Ok(await RoomsQuery(guesthouseId, null, null).FirstAsync(r => r.Id == roomId, ct), "Комната изменена");
    }

    public async Task<GenericResponse> DeleteRoomAsync(Guid guesthouseId, Guid roomId, CancellationToken ct)
    {
        var room = await db.GuesthouseRooms.Include(r => r.Guesthouse)
            .FirstOrDefaultAsync(r => r.Id == roomId && r.GuesthouseId == guesthouseId, ct);
        if (room is null || !IsOwner(room.Guesthouse!.PartnerId))
        {
            return GenericResponse.Fail(RoomNotFound, 404);
        }
        if (await db.GuesthouseBookings.AnyAsync(b => b.RoomId == roomId, ct))
        {
            return GenericResponse.Fail("По комнате есть брони — удалить нельзя, сделайте её неактивной", 409);
        }
        db.GuesthouseRooms.Remove(room);
        await db.SaveChangesAsync(ct);
        return GenericResponse.Done("Комната удалена");
    }

    /// <summary>ФТ-13.10: по каждой ночи занято, закрыто, свободно; по умолчанию 60 дней с сегодняшнего.</summary>
    public async Task<GenericResponse<List<RoomCalendarDto>>> GetCalendarAsync(Guid guesthouseId, DateOnly? from, DateOnly? to, CancellationToken ct)
    {
        var partnerId = await db.Guesthouses.Where(g => g.Id == guesthouseId).Select(g => (Guid?)g.PartnerId).FirstOrDefaultAsync(ct);
        if (partnerId is null || !CanManage(partnerId))
        {
            return GenericResponse<List<RoomCalendarDto>>.NotFound(NotFound);
        }
        var start = from ?? clock.Today;
        var end = to ?? start.AddDays(GuesthouseRules.CalendarDays - 1);
        if (end < start || end.DayNumber - start.DayNumber >= GuesthouseRules.MaxCalendarDays)
        {
            return GenericResponse<List<RoomCalendarDto>>.Fail($"Период календаря — от 1 до {GuesthouseRules.MaxCalendarDays} дней");
        }

        var rooms = await db.GuesthouseRooms.AsNoTracking()
            .Where(r => r.GuesthouseId == guesthouseId)
            .OrderBy(r => r.Name)
            .Select(r => new
            {
                r.Id, r.Name, r.Quantity,
                Nights = r.Nights.Where(n => n.Date >= start && n.Date <= end)
                    .Select(n => new { n.Date, n.BookedCount, n.BlockedCount }).ToList()
            })
            .ToListAsync(ct);

        var result = rooms.Select(r =>
        {
            var byDate = r.Nights.ToDictionary(n => n.Date);
            var days = new List<CalendarDayDto>();
            for (var d = start; d <= end; d = d.AddDays(1))
            {
                byDate.TryGetValue(d, out var n);
                var booked = n?.BookedCount ?? 0;
                var blocked = n?.BlockedCount ?? 0;
                days.Add(new CalendarDayDto { Date = d, Booked = booked, Blocked = blocked, Free = Math.Max(r.Quantity - booked - blocked, 0) });
            }
            return new RoomCalendarDto { RoomId = r.Id, RoomName = r.Name, Quantity = r.Quantity, Days = days };
        }).ToList();
        return GenericResponse<List<RoomCalendarDto>>.Ok(result);
    }

    /// <summary>
    /// ФТ-13.6: BlockedCount на каждую дату From–To задаётся атомарным UPDATE с условием BookedCount + новое ≤ Quantity.
    /// Хоть одна дата не прошла — откат всего диапазона, 409.
    /// </summary>
    public async Task<GenericResponse<RoomCalendarDto>> BlockDatesAsync(Guid roomId, BlockDatesDto dto, CancellationToken ct)
    {
        var room = await db.GuesthouseRooms.AsNoTracking()
            .Where(r => r.Id == roomId)
            .Select(r => new { r.Id, r.Quantity, r.GuesthouseId, r.Guesthouse!.PartnerId })
            .FirstOrDefaultAsync(ct);
        if (room is null || !IsOwner(room.PartnerId))
        {
            return GenericResponse<RoomCalendarDto>.NotFound(RoomNotFound);
        }
        if (dto.To < dto.From || dto.From < clock.Today)
        {
            return GenericResponse<RoomCalendarDto>.Fail("Период: From ≤ To, не раньше сегодняшнего дня");
        }
        if (dto.To.DayNumber - dto.From.DayNumber >= GuesthouseRules.MaxCalendarDays)
        {
            return GenericResponse<RoomCalendarDto>.Fail($"За один раз можно закрыть не больше {GuesthouseRules.MaxCalendarDays} дней");
        }
        if (dto.BlockedCount > room.Quantity)
        {
            return GenericResponse<RoomCalendarDto>.Conflict($"Всего комнат этого типа: {room.Quantity}");
        }

        var blocked = dto.BlockedCount;
        var quantity = room.Quantity;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.EnsureRoomNightsAsync(roomId, dto.From, dto.To.AddDays(1), ct);
        for (var date = dto.From; date <= dto.To; date = date.AddDays(1))
        {
            var day = date;
            var updated = await db.RoomNights
                .Where(n => n.RoomId == roomId && n.Date == day && n.BookedCount + blocked <= quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(n => n.BlockedCount, blocked), ct);
            if (updated == 0)
            {
                await transaction.RollbackAsync(ct);
                return GenericResponse<RoomCalendarDto>.Conflict(
                    $"На {day:dd.MM.yyyy} уже есть брони: закрыть {blocked} из {quantity} комнат нельзя");
            }
        }
        await transaction.CommitAsync(ct);

        logger.LogInformation("Комната {RoomId}: закрыто {Blocked} на {From}–{To}", roomId, blocked, dto.From, dto.To);
        var calendar = await GetCalendarAsync(room.GuesthouseId, dto.From, dto.To, ct);
        return GenericResponse<RoomCalendarDto>.Ok(calendar.Data!.First(r => r.RoomId == roomId),
            blocked == 0 ? "Даты открыты" : "Даты закрыты");
    }

    private IQueryable<GuesthouseRoomDto> RoomsQuery(Guid guesthouseId, DateOnly? checkIn, DateOnly? checkOut)
    {
        var hasDates = checkIn.HasValue && checkOut.HasValue;
        var from = checkIn ?? default;
        var to = checkOut ?? default;
        var en = AppLanguage.IsEnglish;
        var tg = AppLanguage.IsTajik;
        return db.GuesthouseRooms.AsNoTracking()
            .Where(r => r.GuesthouseId == guesthouseId)
            .Select(r => new GuesthouseRoomDto
            {
                Id = r.Id,
                GuesthouseId = r.GuesthouseId,
                Name = tg && r.NameTg != null ? r.NameTg : en && r.NameEn != null ? r.NameEn : r.Name,
                NameEn = r.NameEn,
                NameTg = r.NameTg,
                Capacity = r.Capacity,
                Quantity = r.Quantity,
                PricePerNight = r.PricePerNight,
                IsActive = r.IsActive,
                FreeRooms = hasDates
                    ? r.Quantity - (r.Nights.Where(n => n.Date >= from && n.Date < to).Max(n => (int?)(n.BookedCount + n.BlockedCount)) ?? 0)
                    : null
            });
    }

    private async Task<bool> HasPaidBookingAsync(Guid guesthouseId, CancellationToken ct)
    {
        var clientId = await access.CurrentClientIdAsync(ct);
        return clientId is not null && await db.GuesthouseBookings.AnyAsync(b =>
            b.ClientId == clientId && b.Room!.GuesthouseId == guesthouseId &&
            (b.Status == BookingStatus.Paid || b.Status == BookingStatus.Completed), ct);
    }

    private async Task<(string? Phone, string? Error)> ValidateAsync(CreateGuesthouseDto dto, CancellationToken ct)
    {
        if (dto.Latitude.HasValue != dto.Longitude.HasValue)
            return (null, "Укажите обе координаты или оставьте обе пустыми");
        var country = await db.Destinations.Where(d => d.Id == dto.DestinationId).Select(d => d.Country!.Name).FirstOrDefaultAsync(ct);
        if (country is null)
        {
            return (null, "Направление не найдено");
        }
        if (country != localization.Value.HomeCountry)
        {
            return (null, $"Гостевой дом — только в направлении страны «{localization.Value.HomeCountry}»");
        }
        if (string.IsNullOrWhiteSpace(dto.Phone))
        {
            return (null, null);
        }
        var phone = phones.Normalize(dto.Phone);
        return phone.IsValid ? (phone.E164, null) : (null, phone.Error);
    }

    private static void Apply(Guesthouse house, CreateGuesthouseDto dto, string? phone)
    {
        house.DestinationId = dto.DestinationId;
        house.Name = dto.Name.Trim();
        house.NameEn = dto.NameEn?.Trim();
        house.NameTg = dto.NameTg?.Trim();
        house.Description = dto.Description;
        house.DescriptionEn = dto.DescriptionEn;
        house.DescriptionTg = dto.DescriptionTg;
        house.Address = dto.Address?.Trim();
        house.AltitudeMeters = dto.AltitudeMeters;
        house.Latitude = dto.Latitude;
        house.Longitude = dto.Longitude;
        house.Phone = phone;
        house.ImageUrl = dto.ImageUrl;
        house.BreakfastIncluded = dto.BreakfastIncluded;
        house.IsActive = dto.IsActive;
    }

    private static void Apply(GuesthouseRoom room, CreateRoomDto dto)
    {
        room.Name = dto.Name.Trim();
        room.NameEn = dto.NameEn?.Trim();
        room.NameTg = dto.NameTg?.Trim();
        room.Capacity = dto.Capacity;
        room.Quantity = dto.Quantity;
        room.PricePerNight = dto.PricePerNight;
        room.IsActive = dto.IsActive;
    }

    private string? CheckDates(DateOnly? checkIn, DateOnly? checkOut, bool allowPast)
    {
        if (checkIn.HasValue != checkOut.HasValue)
        {
            return "Укажите обе даты: заезд и выезд";
        }
        if (checkIn is null)
        {
            return null;
        }
        if (checkOut <= checkIn)
        {
            return "Дата выезда должна быть позже даты заезда";
        }
        if (!allowPast && checkIn < clock.Today)
        {
            return "Дата заезда не может быть в прошлом";
        }
        if (checkOut!.Value.DayNumber - checkIn.Value.DayNumber > GuesthouseRules.MaxNights)
        {
            return $"Не больше {GuesthouseRules.MaxNights} ночей";
        }
        return null;
    }

    /// <summary>Изменять дом и комнаты может только сам партнёр.</summary>
    private bool IsOwner(Guid? partnerId) => partnerId is not null && partnerId == currentUser.PartnerId;

    /// <summary>Смотреть скрытый дом и календарь могут сотрудники и сам партнёр.</summary>
    private bool CanManage(Guid? partnerId) => currentUser.IsStaff || IsOwner(partnerId);
}
