using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Partners;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Application.Services.Guesthouses;
using TravelAgency.Application.Identity;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

/// <summary>
/// Партнёры (12.2): анкеты, модерация анкет Admin, профиль и брони партнёра.
/// PartnerId берётся только из токена (ФТ-11.3), паспорта туристов партнёру не отдаются (ФТ-11.5).
/// </summary>
public class PartnerService(
    IAppDbContext db,
    UserManager<AppUser> userManager,
    ICurrentUser currentUser,
    IPhoneNumberService phones,
    INotificationService notifications,
    IDateTimeProvider clock,
    IOptions<PricingOptions> pricing,
    IOptions<LocalizationOptions> localization,
    ILogger<PartnerService> logger) : IPartnerService
{
    private const string NotFound = "Партнёр не найден";

    /// <summary>Проверка анкеты при регистрации: телефон (E.164, уникален), регион в домашней стране.</summary>
    public async Task<(Partner? Partner, List<string> Errors)> PrepareNewAsync(RegisterPartnerDto dto, CancellationToken ct)
    {
        var errors = new List<string>();
        var phone = await CheckPhoneAsync(dto.Phone, null, ct);
        if (phone.Error is not null)
        {
            errors.Add(phone.Error);
        }
        var regionError = await CheckRegionAsync(dto.DestinationId, ct);
        if (regionError is not null)
        {
            errors.Add(regionError);
        }
        if (errors.Count > 0)
        {
            return (null, errors);
        }

        return (new Partner
        {
            Id = Guid.NewGuid(),
            Type = dto.Type,
            CompanyName = dto.CompanyName.Trim(),
            Phone = phone.E164!,
            DestinationId = dto.DestinationId,
            CommissionPercent = pricing.Value.DefaultCommissionPercent,
            Status = PartnerStatus.Pending,
            PayoutDetails = dto.PayoutDetails?.Trim(),
            CreatedAt = clock.UtcNow
        }, errors);
    }

    public async Task<PagedResponse<PartnerDto>> GetListAsync(PartnerFilter filter, CancellationToken ct)
    {
        var search = filter.Search?.Trim().ToLower();
        var query = db.Partners.AsNoTracking()
            .WhereIf(filter.Status.HasValue, p => p.Status == filter.Status)
            .WhereIf(filter.Type.HasValue, p => p.Type == filter.Type)
            .WhereIf(!string.IsNullOrEmpty(search), p => p.CompanyName.ToLower().Contains(search!) ||
                                                         db.Users.Any(u => u.Id == p.UserId && u.Email!.ToLower().Contains(search!)));

        var total = await query.CountAsync(ct);
        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "name" => query.OrderByDir(p => p.CompanyName, filter.SortDesc),
            "status" => query.OrderByDir(p => p.Status, filter.SortDesc),
            _ => query.OrderByDir(p => p.CreatedAt, !filter.SortDesc)
        };
        var items = await Project(ordered.ThenBy(p => p.Id).Page(filter)).ToListAsync(ct);
        items.ForEach(p => p.Phone = phones.Format(p.Phone));
        return PagedResponse<PartnerDto>.Create(items, total, filter);
    }

    /// <summary>
    /// ФТ-11.2, ФТ-11.6: одобрить или заблокировать, задать комиссию. Блокировка выключает вход (IsActive = false),
    /// новый SecurityStamp отзывает выданные токены — партнёр получает новый PartnerStatus при следующем входе.
    /// </summary>
    public async Task<GenericResponse<PartnerDto>> ChangeStatusAsync(Guid id, ChangePartnerStatusDto dto, CancellationToken ct)
    {
        var partner = await db.Partners.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (partner is null)
        {
            return GenericResponse<PartnerDto>.NotFound(NotFound);
        }
        var user = await userManager.FindByIdAsync(partner.UserId.ToString());
        if (user is null)
        {
            return GenericResponse<PartnerDto>.NotFound(NotFound);
        }

        var statusChanged = partner.Status != dto.Status;
        partner.Status = dto.Status;
        if (dto.CommissionPercent is { } percent)
        {
            // Старые брони хранят свой процент и не меняются (12.6).
            partner.CommissionPercent = percent;
        }
        await db.SaveChangesAsync(ct);

        if (statusChanged)
        {
            user.IsActive = dto.Status != PartnerStatus.Blocked;
            await userManager.UpdateAsync(user);
            await userManager.UpdateSecurityStampAsync(user);
            var text = dto.Status switch
            {
                PartnerStatus.Approved => "Ваша анкета партнёра одобрена. Войдите заново, чтобы добавлять туры и гостевые дома.",
                PartnerStatus.Blocked => "Ваша учётная запись партнёра заблокирована. Оплаченные брони обслуживает агентство.",
                _ => "Ваша анкета партнёра возвращена на рассмотрение."
            };
            await notifications.SendAsync(user.Email, "Статус партнёра TravelAgency", text, ct);
        }

        logger.LogInformation("Партнёр {PartnerId}: статус {Status}, комиссия {Percent}%", id, partner.Status, partner.CommissionPercent);
        return GenericResponse<PartnerDto>.Ok(await GetDtoAsync(id, ct), "Статус партнёра изменён");
    }

    public async Task<GenericResponse<PartnerDto>> GetMeAsync(CancellationToken ct) =>
        currentUser.PartnerId is { } id
            ? GenericResponse<PartnerDto>.Ok(await GetDtoAsync(id, ct))
            : GenericResponse<PartnerDto>.Fail("Доступно только партнёру", 403);

    public async Task<GenericResponse<PublicPartnerDto>> GetPublicAsync(Guid id, CancellationToken ct)
    {
        var en = AppLanguage.IsEnglish;
        var tg = AppLanguage.IsTajik;
        var partner = await db.Partners.AsNoTracking()
            .Where(p => p.Id == id && p.Status == PartnerStatus.Approved)
            .Select(p => new PublicPartnerDto
            {
                Id = p.Id,
                CompanyName = p.CompanyName,
                Type = p.Type,
                DestinationName = p.Destination == null ? null : tg && p.Destination.NameTg != null ? p.Destination.NameTg : en && p.Destination.NameEn != null ? p.Destination.NameEn : p.Destination.Name,
                AvatarUrl = p.AvatarUrl,
                AboutRu = p.AboutRu,
                AboutTg = p.AboutTg,
                AboutEn = p.AboutEn
            }).FirstOrDefaultAsync(ct);
        if (partner is null) return GenericResponse<PublicPartnerDto>.NotFound(NotFound);
        partner.Tours = await db.Tours.AsNoTracking().Where(TourRules.PubliclyVisible).Where(t => t.PartnerId == id)
            .OrderBy(t => t.Title).Select(t => new PublicPartnerObjectDto
            {
                Id = t.Id, Title = tg && t.TitleTg != null ? t.TitleTg : en && t.TitleEn != null ? t.TitleEn : t.Title,
                ImageUrl = t.ImageUrl,
                DestinationName = tg && t.Destination!.NameTg != null ? t.Destination.NameTg : en && t.Destination!.NameEn != null ? t.Destination.NameEn : t.Destination!.Name
            }).ToListAsync(ct);
        partner.Guesthouses = await db.Guesthouses.AsNoTracking().Where(GuesthouseRules.PubliclyVisible).Where(g => g.PartnerId == id)
            .OrderBy(g => g.Name).Select(g => new PublicPartnerObjectDto
            {
                Id = g.Id, Title = tg && g.NameTg != null ? g.NameTg : en && g.NameEn != null ? g.NameEn : g.Name,
                ImageUrl = g.ImageUrl,
                DestinationName = tg && g.Destination!.NameTg != null ? g.Destination.NameTg : en && g.Destination!.NameEn != null ? g.Destination.NameEn : g.Destination!.Name
            }).ToListAsync(ct);
        return GenericResponse<PublicPartnerDto>.Ok(partner);
    }

    public async Task<GenericResponse<PartnerDto>> UpdateMeAsync(UpdatePartnerProfileDto dto, CancellationToken ct)
    {
        if (currentUser.PartnerId is not { } id || await db.Partners.FirstOrDefaultAsync(p => p.Id == id, ct) is not { } partner)
        {
            return GenericResponse<PartnerDto>.Fail("Доступно только партнёру", 403);
        }
        var errors = new List<string>();
        var phone = await CheckPhoneAsync(dto.Phone, id, ct);
        if (phone.Error is not null)
        {
            errors.Add(phone.Error);
        }
        var regionError = await CheckRegionAsync(dto.DestinationId, ct);
        if (regionError is not null)
        {
            errors.Add(regionError);
        }
        if (errors.Count > 0)
        {
            return GenericResponse<PartnerDto>.Fail("Профиль не сохранён", 400, errors);
        }

        partner.CompanyName = dto.CompanyName.Trim();
        partner.Phone = phone.E164!;
        var user = await db.Users.FirstOrDefaultAsync(u => u.Id == partner.UserId, ct);
        if (user is not null) user.PhoneNumber = partner.Phone;
        partner.DestinationId = dto.DestinationId;
        partner.PayoutDetails = dto.PayoutDetails?.Trim();
        partner.AvatarUrl = dto.AvatarUrl?.Trim();
        partner.AboutRu = dto.AboutRu?.Trim();
        partner.AboutTg = dto.AboutTg?.Trim();
        partner.AboutEn = dto.AboutEn?.Trim();
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Партнёр {PartnerId} изменил профиль", id);
        return GenericResponse<PartnerDto>.Ok(await GetDtoAsync(id, ct), "Профиль сохранён");
    }

    /// <summary>
    /// ФТ-11.5: брони на туры и гостевые дома партнёра — ФИО туристов и телефон клиента, без паспортов.
    /// Kind = Tour | Guesthouse; без Kind — оба вида: из каждого берётся не больше Page × Size строк, затем слияние.
    /// </summary>
    public async Task<PagedResponse<PartnerBookingDto>> GetMyBookingsAsync(PartnerBookingFilter filter, CancellationToken ct)
    {
        var partnerId = currentUser.PartnerId ?? Guid.Empty;
        var kind = filter.Kind?.Trim().ToLowerInvariant();
        var byDate = filter.SortBy?.ToLowerInvariant() == "date";
        var take = filter.Page * filter.Size;

        var tours = db.Bookings.AsNoTracking()
            .Where(b => b.TourDeparture!.Tour!.PartnerId == partnerId)
            .WhereIf(filter.Status.HasValue, b => b.Status == filter.Status)
            .WhereIf(filter.DateFrom.HasValue, b => b.TourDeparture!.StartDate >= filter.DateFrom)
            .WhereIf(filter.DateTo.HasValue, b => b.TourDeparture!.StartDate <= filter.DateTo);
        var houses = db.GuesthouseBookings.AsNoTracking()
            .Where(b => b.Room!.Guesthouse!.PartnerId == partnerId)
            .WhereIf(filter.Status.HasValue, b => b.Status == filter.Status)
            .WhereIf(filter.DateFrom.HasValue, b => b.CheckIn >= filter.DateFrom)
            .WhereIf(filter.DateTo.HasValue, b => b.CheckIn <= filter.DateTo);

        var total = 0;
        var items = new List<PartnerBookingDto>();
        if (kind is null or "tour")
        {
            total += await tours.CountAsync(ct);
            var ordered = byDate ? tours.OrderByDir(b => b.TourDeparture!.StartDate, filter.SortDesc) : tours.OrderByDir(b => b.CreatedAt, !filter.SortDesc);
            items.AddRange(await ToursPage(ordered.ThenBy(b => b.Id), kind is null ? 0 : (filter.Page - 1) * filter.Size, kind is null ? take : filter.Size)
                .ToListAsync(ct));
        }
        if (kind is null or "guesthouse")
        {
            total += await houses.CountAsync(ct);
            var ordered = byDate ? houses.OrderByDir(b => b.CheckIn, filter.SortDesc) : houses.OrderByDir(b => b.CreatedAt, !filter.SortDesc);
            items.AddRange(await ordered.ThenBy(b => b.Id)
                .Skip(kind is null ? 0 : (filter.Page - 1) * filter.Size).Take(kind is null ? take : filter.Size)
                .Select(b => new PartnerBookingDto
                {
                    Id = b.Id,
                    Number = b.Number,
                    Kind = "Guesthouse",
                    ObjectTitle = b.Room!.Guesthouse!.Name + ", " + b.Room.Name,
                    StartDate = b.CheckIn,
                    EndDate = b.CheckOut,
                    Status = b.Status,
                    Persons = b.GuestsCount,
                    ClientName = b.Client!.LastName + " " + b.Client.FirstName,
                    ClientPhone = b.Client.Phone,
                    TotalAmount = b.TotalAmount,
                    PaidAmount = b.PaidAmount,
                    CommissionAmount = b.CommissionAmount,
                    PartnerAmount = b.PartnerAmount,
                    CreatedAt = b.CreatedAt
                })
                .ToListAsync(ct));
        }
        if (kind is null)
        {
            IEnumerable<PartnerBookingDto> merged = byDate
                ? (filter.SortDesc ? items.OrderByDescending(b => b.StartDate) : items.OrderBy(b => b.StartDate))
                : (filter.SortDesc ? items.OrderBy(b => b.CreatedAt) : items.OrderByDescending(b => b.CreatedAt));
            items = merged.Skip((filter.Page - 1) * filter.Size).Take(filter.Size).ToList();
        }
        items.ForEach(b => b.ClientPhone = phones.Format(b.ClientPhone));
        return PagedResponse<PartnerBookingDto>.Create(items, total, filter);
    }

    private static IQueryable<PartnerBookingDto> ToursPage(IOrderedQueryable<Booking> query, int skip, int take) =>
        query.Skip(skip).Take(take)
            .Select(b => new PartnerBookingDto
            {
                Id = b.Id,
                Number = b.Number,
                Kind = "Tour",
                ObjectTitle = b.TourDeparture!.Tour!.Title,
                StartDate = b.TourDeparture.StartDate,
                EndDate = b.TourDeparture.EndDate,
                Status = b.Status,
                Persons = b.AdultsCount + b.ChildrenCount + b.InfantsCount,
                ClientName = b.Client!.LastName + " " + b.Client.FirstName,
                ClientPhone = b.Client.Phone,
                TotalAmount = b.TotalAmount,
                PaidAmount = b.PaidAmount,
                CommissionAmount = b.CommissionAmount,
                PartnerAmount = b.PartnerAmount,
                CreatedAt = b.CreatedAt,
                Tourists = b.Tourists
                    .OrderBy(t => t.LastName).ThenBy(t => t.FirstName)
                    .Select(t => new PartnerTouristDto { LastName = t.LastName, FirstName = t.FirstName, Category = t.Category })
                    .ToList()
            });

    private async Task<PartnerDto> GetDtoAsync(Guid id, CancellationToken ct)
    {
        var dto = await Project(db.Partners.AsNoTracking().Where(p => p.Id == id)).FirstAsync(ct);
        dto.Phone = phones.Format(dto.Phone);
        return dto;
    }

    private IQueryable<PartnerDto> Project(IQueryable<Partner> query) => query.Select(p => new PartnerDto
    {
        Id = p.Id,
        UserId = p.UserId,
        Email = db.Users.Where(u => u.Id == p.UserId).Select(u => u.Email!).FirstOrDefault() ?? string.Empty,
        FullName = db.Users.Where(u => u.Id == p.UserId).Select(u => u.FullName).FirstOrDefault() ?? string.Empty,
        Type = p.Type,
        CompanyName = p.CompanyName,
        Phone = p.Phone,
        DestinationId = p.DestinationId,
        DestinationName = p.Destination != null ? p.Destination.Name : null,
        CommissionPercent = p.CommissionPercent,
        Status = p.Status,
        PayoutDetails = p.PayoutDetails,
        AvatarUrl = p.AvatarUrl,
        AboutRu = p.AboutRu,
        AboutTg = p.AboutTg,
        AboutEn = p.AboutEn,
        CreatedAt = p.CreatedAt,
        ToursCount = p.Tours.Count
    });

    private async Task<(string? E164, string? Error)> CheckPhoneAsync(string input, Guid? exceptId, CancellationToken ct)
    {
        var phone = phones.Normalize(input);
        if (!phone.IsValid)
        {
            return (null, phone.Error);
        }
        // Уникальность — по нормализованному номеру (ФТ-14.8).
        if (await db.Partners.AnyAsync(p => p.Phone == phone.E164 && p.Id != exceptId, ct))
        {
            return (null, "Партнёр с таким телефоном уже зарегистрирован");
        }
        return (phone.E164, null);
    }

    private async Task<string?> CheckRegionAsync(Guid? destinationId, CancellationToken ct)
    {
        if (destinationId is null)
        {
            return null;
        }
        var country = await db.Destinations.Where(d => d.Id == destinationId).Select(d => d.Country!.Name).FirstOrDefaultAsync(ct);
        if (country is null)
        {
            return "Направление не найдено";
        }
        return country == localization.Value.HomeCountry ? null : $"Основной регион партнёра — направление в стране «{localization.Value.HomeCountry}»";
    }
}
