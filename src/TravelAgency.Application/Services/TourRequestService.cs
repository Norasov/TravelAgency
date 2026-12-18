using Microsoft.EntityFrameworkCore;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.TourRequests;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services;

public class TourRequestService(
    IAppDbContext db,
    IPhoneNumberService phoneNumbers,
    IDateTimeProvider clock,
    INotificationService notifications) : ITourRequestService
{
    private static readonly string[] Statuses = ["New", "Contacted", "Closed"];
    private static readonly string[] Languages = ["ru", "tg", "en"];

    public async Task<GenericResponse<TourRequestDto>> CreateAsync(CreateTourRequestDto input, CancellationToken ct)
    {
        var name = input.Name?.Trim() ?? string.Empty;
        var wishes = input.Wishes?.Trim();
        if (name.Length is < 1 or > 100 || wishes?.Length > 2000 || !Languages.Contains(input.Language))
            return GenericResponse<TourRequestDto>.Fail("Проверьте имя, пожелания и язык заявки");
        if (input.DateFrom.HasValue != input.DateTo.HasValue ||
            input.DateFrom is { } from && (from < clock.Today || input.DateTo < from))
            return GenericResponse<TourRequestDto>.Fail("Проверьте даты поездки");
        var phone = phoneNumbers.Normalize(input.Phone);
        if (!phone.IsValid) return GenericResponse<TourRequestDto>.Fail(phone.Error ?? "Проверьте телефон");

        var now = clock.UtcNow;
        var request = new TourRequest
        {
            Id = Guid.NewGuid(), Name = name, Phone = phone.E164!, DateFrom = input.DateFrom,
            DateTo = input.DateTo, Wishes = wishes, Language = input.Language,
            CreatedAt = now, UpdatedAt = now
        };
        db.TourRequests.Add(request);
        await db.SaveChangesAsync(ct);

        var emails = await (from user in db.Users.AsNoTracking()
                            join userRole in db.UserRoles.AsNoTracking() on user.Id equals userRole.UserId
                            join role in db.Roles.AsNoTracking() on userRole.RoleId equals role.Id
                            where user.IsActive && (role.Name == "Manager" || role.Name == "Admin") && user.Email != null
                            select user.Email!).Distinct().ToListAsync(ct);
        foreach (var email in emails)
            await notifications.SendAsync(email, "Новая заявка на маршрут по Памиру",
                $"Заявка {request.Id}: {request.Name}, {request.Phone}. Даты: {request.DateFrom} — {request.DateTo}. Пожелания: {request.Wishes}", ct);

        return GenericResponse<TourRequestDto>.Created(Map(request));
    }

    public async Task<PagedResponse<TourRequestDto>> GetListAsync(PagedFilter filter, string? status, CancellationToken ct)
    {
        if (status is not null && !Statuses.Contains(status))
            return PagedResponse<TourRequestDto>.Invalid("Неизвестный статус заявки");
        var query = db.TourRequests.AsNoTracking().Where(r => status == null || r.Status == status);
        var total = await query.CountAsync(ct);
        var page = Math.Max(1, filter.PageNumber);
        var size = filter.PageSize < 1 ? PagedFilter.DefaultPageSize : Math.Min(filter.PageSize, PagedFilter.MaxPageSize);
        var rows = await query.OrderByDescending(r => r.CreatedAt).ThenByDescending(r => r.Id)
            .Skip((page - 1) * size).Take(size).ToListAsync(ct);
        return PagedResponse<TourRequestDto>.Create(rows.Select(Map).ToList(), total, filter);
    }

    public async Task<GenericResponse<TourRequestDto>> ChangeStatusAsync(Guid id, ChangeTourRequestStatusDto input, CancellationToken ct)
    {
        if (!Statuses.Contains(input.Status)) return GenericResponse<TourRequestDto>.Fail("Неизвестный статус заявки");
        var request = await db.TourRequests.FindAsync([id], ct);
        if (request is null) return GenericResponse<TourRequestDto>.NotFound();
        request.Status = input.Status;
        request.UpdatedAt = clock.UtcNow;
        await db.SaveChangesAsync(ct);
        return GenericResponse<TourRequestDto>.Ok(Map(request));
    }

    private static TourRequestDto Map(TourRequest r) => new()
    {
        Id = r.Id, Name = r.Name, Phone = r.Phone, DateFrom = r.DateFrom, DateTo = r.DateTo,
        Wishes = r.Wishes, Language = r.Language, Status = r.Status,
        CreatedAt = r.CreatedAt, UpdatedAt = r.UpdatedAt
    };
}
