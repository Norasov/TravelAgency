using Microsoft.EntityFrameworkCore;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

public class BookingQueryService(IAppDbContext db, IBookingAccess access, BookingRules rules) : IBookingQueryService
{
    /// <summary>ФТ-5.6: BookingFilter + пагинация. Where → Count → OrderBy → Skip/Take → Select.</summary>
    public async Task<PagedResponse<BookingListItemDto>> GetListAsync(BookingFilter filter, CancellationToken ct)
    {
        var number = filter.Number?.Trim().ToUpperInvariant();
        var query = (await access.VisibleBookingsAsync(ct)).AsNoTracking()
            .WhereIf(filter.Status.HasValue, b => b.Status == filter.Status)
            .WhereIf(filter.StartFrom.HasValue, b => b.TourDeparture!.StartDate >= filter.StartFrom)
            .WhereIf(filter.StartTo.HasValue, b => b.TourDeparture!.StartDate <= filter.StartTo)
            .WhereIf(filter.ClientId.HasValue, b => b.ClientId == filter.ClientId)
            .WhereIf(filter.ManagerId.HasValue, b => b.ManagerId == filter.ManagerId)
            .WhereIf(filter.DestinationId.HasValue, b => b.TourDeparture!.Tour!.DestinationId == filter.DestinationId)
            .WhereIf(!string.IsNullOrEmpty(number), b => b.Number.Contains(number!));

        var total = await query.CountAsync(ct);
        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "startdate" => query.OrderByDir(b => b.TourDeparture!.StartDate, filter.SortDesc),
            "total" => query.OrderByDir(b => b.TotalAmount, filter.SortDesc),
            _ => query.OrderByDir(b => b.CreatedAt, filter.SortBy is null || filter.SortDesc)
        };
        var items = await ordered.ThenBy(b => b.Id).Page(filter).Select(BookingProjections.ToListItem).ToListAsync(ct);
        return PagedResponse<BookingListItemDto>.Create(items, total, filter);
    }

    /// <summary>Свои брони клиента (ФТ-9.3).</summary>
    public async Task<PagedResponse<BookingListItemDto>> GetMyAsync(PagedFilter filter, CancellationToken ct)
    {
        var clientId = await access.CurrentClientIdAsync(ct);
        var query = db.Bookings.AsNoTracking().Where(b => clientId != null && b.ClientId == clientId);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(b => b.CreatedAt).ThenBy(b => b.Id)
            .Page(filter).Select(BookingProjections.ToListItem).ToListAsync(ct);
        return PagedResponse<BookingListItemDto>.Create(items, total, filter);
    }

    public async Task<GenericResponse<BookingDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await LoadDetailsAsync(db, await access.VisibleBookingsAsync(ct), rules, id, access.IsStaff, ct);
        return dto is null ? GenericResponse<BookingDto>.NotFound("Бронь не найдена") : GenericResponse<BookingDto>.Ok(dto);
    }

    /// <summary>Детали брони из источника с уже применёнными правами. Используется и сервисами изменения броней.</summary>
    public static async Task<BookingDto?> LoadDetailsAsync(IAppDbContext db, IQueryable<Booking> source, BookingRules rules, Guid id, bool isStaff, CancellationToken ct)
    {
        var dto = await source.AsNoTracking()
            .Where(b => b.Id == id)
            .Select(ToDetails(db))
            .FirstOrDefaultAsync(ct);
        if (dto is null)
        {
            return null;
        }

        dto.DebtAmount = dto.Status is BookingStatus.New or BookingStatus.Confirmed or BookingStatus.Paid
            ? dto.TotalAmount - dto.PaidAmount
            : 0;
        if (dto.Status is BookingStatus.New or BookingStatus.Confirmed)
        {
            var complete = dto.Tourists.Count == dto.AdultsCount + dto.ChildrenCount + dto.InfantsCount &&
                           dto.Tourists.All(t => t.PassportNumber != null && rules.PassportValid(t.PassportExpiry, dto.EndDate));
            if (!complete)
            {
                dto.Warnings.Add("Для перехода в Paid внесите всех туристов с паспортами, действующими 6 месяцев после поездки");
            }
        }
        if (!isStaff)
        {
            // Доли агентства и партнёра — внутренняя информация: клиенту не отдаются.
            dto.CommissionPercent = null;
            dto.CommissionAmount = null;
            dto.PartnerAmount = null;
        }
        return dto;
    }

    private static System.Linq.Expressions.Expression<Func<Booking, BookingDto>> ToDetails(IAppDbContext db) => b => new BookingDto
    {
        Id = b.Id,
        Number = b.Number,
        Status = b.Status,
        ClientId = b.ClientId,
        ClientName = b.Client!.LastName + " " + b.Client.FirstName,
        ManagerId = b.ManagerId,
        DepartureId = b.TourDepartureId,
        TourId = b.TourDeparture!.TourId,
        TourTitle = b.TourDeparture.Tour!.Title,
        DestinationName = b.TourDeparture.Tour.Destination!.Name,
        MeetingPoint = b.Status == BookingStatus.Paid || b.Status == BookingStatus.Completed ? b.TourDeparture.Tour.MeetingPoint : null,
        Latitude = b.Status == BookingStatus.Paid || b.Status == BookingStatus.Completed ? b.TourDeparture.Tour.Latitude : null,
        Longitude = b.Status == BookingStatus.Paid || b.Status == BookingStatus.Completed ? b.TourDeparture.Tour.Longitude : null,
        StartDate = b.TourDeparture.StartDate,
        EndDate = b.TourDeparture.EndDate,
        RoomTypeName = b.RoomType != null ? b.RoomType.Name : null,
        MealPlanName = b.MealPlan != null ? b.MealPlan.Name : null,
        RoomTypeId = b.RoomTypeId,
        MealPlanId = b.MealPlanId,
        AdultsCount = b.AdultsCount,
        ChildrenCount = b.ChildrenCount,
        InfantsCount = b.InfantsCount,
        BaseAmount = b.BaseAmount,
        MealAmount = b.MealAmount,
        ServicesAmount = b.ServicesAmount,
        DiscountPercent = b.DiscountPercent,
        DiscountAmount = b.DiscountAmount,
        TotalAmount = b.TotalAmount,
        PrepaymentAmount = b.PrepaymentAmount,
        PaidAmount = b.PaidAmount,
        PenaltyAmount = b.PenaltyAmount,
        CommissionPercent = b.CommissionPercent,
        CommissionAmount = b.CommissionAmount,
        PartnerAmount = b.PartnerAmount,
        ExpiresAt = b.ExpiresAt,
        CreatedAt = b.CreatedAt,
        ConfirmedAt = b.ConfirmedAt,
        CancelledAt = b.CancelledAt,
        CancelReason = b.CancelReason,
        Comment = b.Comment,
        Tourists = b.Tourists.OrderBy(t => t.LastName).Select(t => new TouristDto
        {
            Id = t.Id, LastName = t.LastName, FirstName = t.FirstName, BirthDate = t.BirthDate,
            Category = t.Category, PassportNumber = t.PassportNumber, PassportExpiry = t.PassportExpiry
        }).ToList(),
        Services = b.Services.Select(s => new BookingServiceLineDto
        {
            ExtraServiceId = s.ExtraServiceId, Name = s.ExtraService!.Name, UnitPrice = s.UnitPrice,
            Quantity = s.Quantity, Amount = s.Amount
        }).ToList(),
        Payments = b.Payments.OrderBy(p => p.PaidAt).Select(p => new PaymentDto
        {
            Id = p.Id, Type = p.Type, Method = p.Method, Amount = p.Amount, PaidAt = p.PaidAt, Comment = p.Comment,
            UserName = db.Users.Where(u => u.Id == p.UserId).Select(u => u.FullName).FirstOrDefault()
        }).ToList(),
        History = b.StatusHistory.OrderBy(h => h.ChangedAt).Select(h => new StatusHistoryDto
        {
            FromStatus = h.FromStatus, ToStatus = h.ToStatus, ChangedAt = h.ChangedAt, UserId = h.UserId, Comment = h.Comment,
            UserName = db.Users.Where(u => u.Id == h.UserId).Select(u => u.FullName).FirstOrDefault()
        }).ToList()
    };
}
