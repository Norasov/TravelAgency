using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

/// <summary>
/// Туры: каталог, карточка, создание и изменение сотрудником или одобренным партнёром (ФТ-12.1),
/// модерация туров партнёров (ФТ-11.4). Партнёр видит и меняет только свои туры: PartnerId — из токена (ФТ-11.3).
/// </summary>
public class TourService(
    IAppDbContext db,
    IMapper mapper,
    IAppCache cache,
    IDateTimeProvider clock,
    ICurrentUser currentUser,
    IOptions<LocalizationOptions> localization,
    ICurrencyService currencies,
    ILogger<TourService> logger) : ITourService
{
    private const int NearestDeparturesCount = 5;
    private const string NotFound = "Тур не найден";
    private readonly string _home = localization.Value.HomeCountry;

    public async Task<PagedResponse<TourListItemDto>> GetStaffListAsync(StaffTourFilter filter, CancellationToken ct)
    {
        var search = filter.Search?.Trim().ToLowerInvariant();
        var query = db.Tours.AsNoTracking();
        if (!string.IsNullOrEmpty(search))
            query = query.Where(t => t.Title.ToLower().Contains(search) ||
                (t.TitleEn != null && t.TitleEn.ToLower().Contains(search)) ||
                (t.TitleTg != null && t.TitleTg.ToLower().Contains(search)) ||
                t.Destination!.Name.ToLower().Contains(search) ||
                (t.Destination.NameEn != null && t.Destination.NameEn.ToLower().Contains(search)) ||
                (t.Destination.NameTg != null && t.Destination.NameTg.ToLower().Contains(search)));
        var total = await query.CountAsync(ct);
        var items = (await query.OrderBy(t => t.Title).ThenBy(t => t.Id).Page(filter)
            .Select(TourProjections.ToListItem(clock.Today, _home, AppLanguage.IsEnglish, AppLanguage.IsTajik))
            .ToListAsync(ct)).RoundPrices(await currencies.GetPricerAsync(ct));
        return PagedResponse<TourListItemDto>.Create(items, total, filter);
    }

    public async Task<PagedResponse<PendingModerationItemDto>> GetPendingAsync(PagedFilter filter, CancellationToken ct)
    {
        var query = db.Tours.AsNoTracking().Where(t => t.ModerationStatus == ModerationStatus.Pending);
        var total = await query.CountAsync(ct);
        var en = AppLanguage.IsEnglish;
        var tg = AppLanguage.IsTajik;
        var items = await query.OrderBy(t => t.CreatedAt).ThenBy(t => t.Id).Page(filter)
            .Select(t => new PendingModerationItemDto
            {
                Id = t.Id,
                Title = tg && t.TitleTg != null ? t.TitleTg : en && t.TitleEn != null ? t.TitleEn : t.Title,
                PartnerName = t.Partner!.CompanyName,
                DestinationName = tg && t.Destination!.NameTg != null ? t.Destination.NameTg : en && t.Destination!.NameEn != null ? t.Destination.NameEn : t.Destination!.Name,
                CreatedAt = t.CreatedAt
            }).ToListAsync(ct);
        return PagedResponse<PendingModerationItemDto>.Create(items, total, filter);
    }

    /// <summary>
    /// Каталог (ФТ-4.3, ФТ-12.2): фильтры добавляются в IQueryable, только если заполнены;
    /// затем Count → OrderBy → Skip/Take → Select в DTO (7.1). Туры на модерации и заблокированных партнёров не видны.
    /// </summary>
    public async Task<PagedResponse<TourListItemDto>> GetCatalogAsync(TourFilter filter, CancellationToken ct)
    {
        var today = clock.Today;
        var home = _home;
        var language = filter.GuideLanguage?.Trim().ToLowerInvariant();
        var query = db.Tours.AsNoTracking()
            .Where(TourRules.PubliclyVisible)
            .Where(t => t.Destination!.IsActive)
            .WhereIf(filter.CountryId.HasValue, t => t.Destination!.CountryId == filter.CountryId)
            .WhereIf(filter.DestinationId.HasValue, t => t.DestinationId == filter.DestinationId)
            .WhereIf(filter.TourType.HasValue, t => t.TourType == filter.TourType)
            .WhereIf(filter.Nights.HasValue, t => t.Nights == filter.Nights)
            .WhereIf(filter.HotelStars.HasValue, t => t.Hotel!.Stars == filter.HotelStars)
            .WhereIf(filter.Domestic == true, t => t.Destination!.Country!.Name == home)
            .WhereIf(filter.Domestic == false, t => t.Destination!.Country!.Name != home)
            .WhereIf(filter.PartnerId.HasValue, t => t.PartnerId == filter.PartnerId)
            .WhereIf(!string.IsNullOrEmpty(language),
                t => t.GuideLanguages != null && ("," + t.GuideLanguages + ",").Contains("," + language + ","));

        // Weekend (DECISIONS п. 24) сужает диапазон дат выездов до ближайших пятницы–воскресенья.
        var dateFrom = filter.DateFrom;
        var dateTo = filter.DateTo;
        if (filter.Weekend == true)
        {
            var (friday, sunday) = TourRules.NextWeekend(today);
            dateFrom = dateFrom is { } f && f > friday ? f : friday;
            dateTo = dateTo is { } t && t < sunday ? t : sunday;
        }

        // Условия на выезды: даты, цена «от», свободные места. Тур попадает в каталог,
        // если у него есть хотя бы один открытый будущий выезд, подходящий под все условия сразу.
        var byDeparture = dateFrom.HasValue || dateTo.HasValue || filter.PriceFrom.HasValue ||
                          filter.PriceTo.HasValue || filter.OnlyAvailable == true;
        if (byDeparture)
        {
            var onlyAvailable = filter.OnlyAvailable == true;
            query = query.Where(t => t.Departures.Any(d =>
                d.Status == DepartureStatus.Open && d.StartDate >= today &&
                (!dateFrom.HasValue || d.StartDate >= dateFrom) &&
                (!dateTo.HasValue || d.StartDate <= dateTo) &&
                // Фильтр цены — в сомони: BasePrice переводится по курсу валюты тура (ФТ-14.6).
                (!filter.PriceFrom.HasValue || t.BasePrice * t.Currency!.RateToTjs * d.SeasonCoefficient >= filter.PriceFrom) &&
                (!filter.PriceTo.HasValue || t.BasePrice * t.Currency!.RateToTjs * d.SeasonCoefficient <= filter.PriceTo) &&
                (!onlyAvailable || d.ReservedSeats < d.TotalSeats)));
        }

        var total = await query.CountAsync(ct);

        var en = AppLanguage.IsEnglish;
        var tg = AppLanguage.IsTajik;
        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "title" => query.OrderByDir(t => tg && t.TitleTg != null ? t.TitleTg : en && t.TitleEn != null ? t.TitleEn : t.Title, filter.SortDesc),
            "nights" => query.OrderByDir(t => t.Nights, filter.SortDesc),
            "popularity" => query.OrderByDescending(t => db.Bookings.Count(b =>
                b.TourDeparture!.TourId == t.Id && b.Status != BookingStatus.Cancelled && b.Status != BookingStatus.Expired)),
            "date" => query.OrderByDir(t => t.Departures
                .Where(d => d.Status == DepartureStatus.Open && d.StartDate > today)
                .Min(d => (DateOnly?)d.StartDate), filter.SortDesc),
            _ => query.OrderByDir(t => t.BasePrice * t.Currency!.RateToTjs, filter.SortDesc)
        };

        var pricer = await currencies.GetPricerAsync(ct);
        var items = (await ordered.ThenBy(t => t.Id)
                .Page(filter)
                .Select(TourProjections.ToListItem(today, home, en, tg))
                .ToListAsync(ct))
            .RoundPrices(pricer);

        return PagedResponse<TourListItemDto>.Create(items, total, filter);
    }

    /// <summary>Карточка тура (ФТ-4.4): описание, отель, ближайшие выезды со свободными местами и ценой «от».</summary>
    public async Task<GenericResponse<TourDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        // Описание тура — из кэша (9.3); видимость, выезды, места и цена всегда читаются из БД.
        // Ключ кэша — с суффиксом языка (tour:{id}:ru / tour:{id}:en, ФТ-14.3); перевод выбирается в SQL.
        var en = AppLanguage.IsEnglish;
        var home = _home;
        var cached = await cache.GetOrCreateTourAsync(id, async token =>
        {
            var tour = await db.Tours.AsNoTracking()
                .Where(t => t.Id == id)
                .ProjectTo<TourDto>(mapper.ConfigurationProvider, new { en, tg = AppLanguage.IsTajik, home })
                .FirstOrDefaultAsync(token);
            if (tour is not null) tour.Photos = await PhotoGallery.LoadAsync(db, PhotoOwnerType.Tour, id, tour.ImageUrl, token);
            return tour;
        }, ct);
        if (cached is null)
        {
            cache.RemoveTour(id);
            return GenericResponse<TourDto>.NotFound(NotFound);
        }
        // Тур на модерации или заблокированного партнёра видят только сотрудники и сам партнёр (ФТ-11.4, ФТ-11.6).
        if (!CanManage(cached.PartnerId) && !await db.Tours.Where(t => t.Id == id).AnyAsync(TourRules.PubliclyVisible, ct))
        {
            return GenericResponse<TourDto>.NotFound(NotFound);
        }
        var dto = cached.Copy();
        if (!CanManage(cached.PartnerId))
        {
            dto.MeetingPoint = null;
            dto.Latitude = null;
            dto.Longitude = null;
        }

        var today = clock.Today;
        // Курс не кэшируется вместе с туром: цена «от» в сомони всегда по текущему курсу.
        var rate = await db.Currencies.Where(c => c.Code == dto.BasePriceCurrency).Select(c => c.RateToTjs).FirstAsync(ct);
        var pricer = await currencies.GetPricerAsync(ct);
        dto.NearestDepartures = await db.TourDepartures.AsNoTracking()
            .Where(d => d.TourId == id && d.Status == DepartureStatus.Open && d.StartDate > today && d.ReservedSeats < d.TotalSeats)
            .OrderBy(d => d.StartDate)
            .Take(NearestDeparturesCount)
            .ProjectTo<DepartureListItemDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);
        foreach (var departure in dto.NearestDepartures)
        {
            departure.PriceFrom = Money.Round(dto.BasePrice * rate * departure.SeasonCoefficient);
            departure.ApproxPrices = pricer.For(departure.PriceFrom);
        }
        dto.PriceFrom = dto.NearestDepartures.Count > 0 ? dto.NearestDepartures.Min(d => d.PriceFrom) : null;
        dto.ApproxPrices = pricer.For(dto.PriceFrom);

        return GenericResponse<TourDto>.Ok(dto);
    }

    /// <summary>
    /// Тур агентства создаёт Manager — он сразу в каталоге. Тур партнёра (PartnerId из токена) — только во внутреннем
    /// направлении и попадает в каталог после одобрения Admin (ModerationStatus = Pending).
    /// </summary>
    public async Task<GenericResponse<TourDto>> CreateAsync(CreateTourDto dto, CancellationToken ct)
    {
        var partnerId = currentUser.IsStaff ? null : currentUser.PartnerId;
        var error = await ValidateAsync(dto, partnerId, ct);
        if (error is not null)
        {
            return GenericResponse<TourDto>.Fail(error);
        }

        var tour = mapper.Map<Tour>(dto);
        tour.Id = Guid.NewGuid();
        tour.CreatedAt = clock.UtcNow;
        tour.PartnerId = partnerId;
        tour.ModerationStatus = partnerId is null ? ModerationStatus.Approved : ModerationStatus.Pending;
        if (dto.PhotoUrls is not null) tour.ImageUrl = await PhotoGallery.ReplaceAsync(db, PhotoOwnerType.Tour, tour.Id, dto.PhotoUrls, ct);
        db.Tours.Add(tour);
        await db.SaveChangesAsync(ct);
        cache.RemoveTour(tour.Id);

        logger.LogInformation("Тур {TourId} создан, партнёр {PartnerId}, модерация {Moderation}", tour.Id, partnerId, tour.ModerationStatus);
        return GenericResponse<TourDto>.Created((await GetByIdAsync(tour.Id, ct)).Data!,
            partnerId is null ? "Тур создан" : "Тур создан и отправлен на модерацию");
    }

    public async Task<GenericResponse<TourDto>> UpdateAsync(Guid id, UpdateTourDto dto, CancellationToken ct)
    {
        var tour = await db.Tours.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tour is null || !CanManage(tour.PartnerId))
        {
            return GenericResponse<TourDto>.NotFound(NotFound);
        }
        var error = await ValidateAsync(dto, tour.PartnerId, ct);
        if (error is not null)
        {
            return GenericResponse<TourDto>.Fail(error);
        }
        if (dto.Nights != tour.Nights && await db.TourDepartures.AnyAsync(d => d.TourId == id, ct))
        {
            return GenericResponse<TourDto>.Conflict("Нельзя изменить число ночей у тура с выездами: даты выездов уже рассчитаны");
        }

        // Цены уже оформленных броней не меняются (3.6): они хранятся в самих бронях.
        mapper.Map(dto, tour);
        tour.UpdatedAt = clock.UtcNow;
        if (dto.PhotoUrls is not null) tour.ImageUrl = await PhotoGallery.ReplaceAsync(db, PhotoOwnerType.Tour, tour.Id, dto.PhotoUrls, ct);
        if (tour.ModerationStatus == ModerationStatus.Rejected && !currentUser.IsStaff)
        {
            // Исправленный партнёром тур снова уходит на модерацию (DECISIONS п. 55).
            tour.ModerationStatus = ModerationStatus.Pending;
            tour.ModerationComment = null;
        }
        await db.SaveChangesAsync(ct);
        cache.RemoveTour(tour.Id);

        logger.LogInformation("Тур {TourId} изменён", id);
        return GenericResponse<TourDto>.Ok((await GetByIdAsync(id, ct)).Data!, "Тур изменён");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var tour = await db.Tours.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tour is null || !CanManage(tour.PartnerId))
        {
            return GenericResponse.Fail(NotFound, 404);
        }
        if (await db.TourDepartures.AnyAsync(d => d.TourId == id, ct))
        {
            return GenericResponse.Fail("У тура есть выезды — удалить нельзя, сделайте его неактивным (IsActive = false)", 409);
        }

        db.Tours.Remove(tour);
        await PhotoGallery.RemoveAllAsync(db, PhotoOwnerType.Tour, tour.Id, ct);
        await db.SaveChangesAsync(ct);
        cache.RemoveTour(tour.Id);

        logger.LogInformation("Тур {TourId} удалён", id);
        return GenericResponse.Done("Тур удалён");
    }

    /// <summary>ФТ-11.4: Admin одобряет тур или отклоняет его с причиной.</summary>
    public async Task<GenericResponse<TourDto>> ModerateAsync(Guid id, ModerationDto dto, CancellationToken ct)
    {
        if (dto.Status == ModerationStatus.Pending)
        {
            return GenericResponse<TourDto>.Fail("Решение модерации — Approved или Rejected");
        }
        if (dto.Status == ModerationStatus.Rejected && string.IsNullOrWhiteSpace(dto.Comment))
        {
            return GenericResponse<TourDto>.Fail("Укажите причину отклонения");
        }
        var tour = await db.Tours.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tour is null)
        {
            return GenericResponse<TourDto>.NotFound(NotFound);
        }

        tour.ModerationStatus = dto.Status;
        tour.ModerationComment = dto.Status == ModerationStatus.Rejected ? dto.Comment!.Trim() : null;
        tour.UpdatedAt = clock.UtcNow;
        await db.SaveChangesAsync(ct);
        cache.RemoveTour(id);

        logger.LogInformation("Модерация тура {TourId}: {Status}", id, dto.Status);
        return GenericResponse<TourDto>.Ok((await GetByIdAsync(id, ct)).Data!,
            dto.Status == ModerationStatus.Approved ? "Тур одобрен и опубликован" : "Тур отклонён");
    }

    /// <summary>Свои туры партнёра со статусом модерации (GET /partners/me/tours).</summary>
    public async Task<GenericResponse<List<PartnerTourDto>>> GetMyToursAsync(CancellationToken ct)
    {
        if (currentUser.PartnerId is not { } partnerId)
        {
            return GenericResponse<List<PartnerTourDto>>.Fail("Доступно только партнёру", 403);
        }
        var items = await db.Tours.AsNoTracking()
            .Where(t => t.PartnerId == partnerId)
            .OrderByDescending(t => t.CreatedAt)
            .Select(t => new PartnerTourDto
            {
                Id = t.Id,
                Title = t.Title,
                DestinationName = t.Destination!.Name,
                TourType = t.TourType,
                Nights = t.Nights,
                BasePrice = t.BasePrice,
                MeetingPoint = t.MeetingPoint,
                Latitude = t.Latitude,
                Longitude = t.Longitude,
                MinParticipants = t.MinParticipants,
                IsActive = t.IsActive,
                ModerationStatus = t.ModerationStatus,
                ModerationComment = t.ModerationComment,
                DeparturesCount = t.Departures.Count
            })
            .ToListAsync(ct);
        return GenericResponse<List<PartnerTourDto>>.Ok(items);
    }

    /// <summary>Сотрудник управляет любым туром, партнёр — только своим.</summary>
    private bool CanManage(Guid? tourPartnerId) =>
        currentUser.IsStaff || (tourPartnerId is not null && tourPartnerId == currentUser.PartnerId);

    private async Task<string?> ValidateAsync(CreateTourDto dto, Guid? partnerId, CancellationToken ct)
    {
        if (dto.Latitude.HasValue != dto.Longitude.HasValue)
            return "Укажите обе координаты или оставьте обе пустыми";
        var destination = await db.Destinations.Where(d => d.Id == dto.DestinationId)
            .Select(d => new { CountryName = d.Country!.Name })
            .FirstOrDefaultAsync(ct);
        if (destination is null)
        {
            return "Направление не найдено";
        }
        var currency = dto.BasePriceCurrency.ToUpperInvariant();
        if (!CurrencyPolicy.IsSelectable(currency) || !await db.Currencies.AnyAsync(c => c.Code == currency, ct))
        {
            return $"Валюта {currency} не найдена: доступны валюты из GET /currencies";
        }
        var isDomestic = destination.CountryName == _home;
        if (partnerId is not null && !isDomestic)
        {
            return $"Партнёр добавляет только внутренние туры (направление в стране «{_home}»)";
        }
        if (dto.HotelId is null)
        {
            // ФТ-12.3: отеля может не быть только у внутреннего тура.
            return isDomestic ? null : "Для зарубежного тура укажите отель";
        }

        var hotelDestination = await db.Hotels.Where(h => h.Id == dto.HotelId)
            .Select(h => (Guid?)h.DestinationId)
            .FirstOrDefaultAsync(ct);
        if (hotelDestination is null)
        {
            return "Отель не найден";
        }
        return hotelDestination != dto.DestinationId ? "Отель должен быть в том же направлении, что и тур" : null;
    }
}
