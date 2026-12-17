using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

/// <summary>Список туристов брони (ФТ-5.5): менеджер или сам клиент.</summary>
public class TouristService(
    IAppDbContext db,
    IBookingAccess access,
    BookingRules rules,
    IBookingWorkflow workflow,
    ILogger<TouristService> logger) : ITouristService
{
    public async Task<GenericResponse<BookingDto>> UpdateTouristsAsync(Guid bookingId, UpdateTouristsDto dto, CancellationToken ct)
    {
        var booking = await (await access.VisibleBookingsAsync(ct))
            .Include(b => b.Tourists)
            .Include(b => b.TourDeparture)
            .FirstOrDefaultAsync(b => b.Id == bookingId, ct);
        if (booking is null)
        {
            return GenericResponse<BookingDto>.NotFound("Бронь не найдена");
        }
        if (!BookingStateMachine.Active.Contains(booking.Status))
        {
            return GenericResponse<BookingDto>.Conflict("Туристов можно менять только в активной брони (New, Confirmed, Paid)");
        }

        var start = booking.TourDeparture!.StartDate;
        var end = booking.TourDeparture.EndDate;
        var errors = await rules.ValidateTouristsAsync(dto.Tourists, booking.AdultsCount, booking.ChildrenCount,
            booking.InfantsCount, start, end, booking.Id, ct);
        if (booking.Status == BookingStatus.Paid &&
            dto.Tourists.Any(t => string.IsNullOrWhiteSpace(t.PassportNumber) || !rules.PassportValid(t.PassportExpiry, end)))
        {
            errors.Add("В оплаченной брони у всех туристов должны быть действующие паспорта");
        }
        if (errors.Count > 0)
        {
            return GenericResponse<BookingDto>.Fail("Ошибка в списке туристов", 400, errors);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        db.BookingTourists.RemoveRange(booking.Tourists);
        booking.Tourists = BookingRules.ToEntities(dto.Tourists, booking.Id, start);
        db.BookingTourists.AddRange(booking.Tourists);

        // Оплата 100% уже была, ждали только паспорта (DECISIONS п. 22).
        var becamePaid = booking.Status == BookingStatus.Confirmed &&
                         booking.PaidAmount == booking.TotalAmount &&
                         rules.PassportsComplete(booking, end) &&
                         workflow.ChangeStatus(booking, BookingStatus.Paid, "Оплачено полностью, паспорта внесены", access.UserId);

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Туристы брони {BookingNumber} обновлены: {Count}", booking.Number, dto.Tourists.Count);
        if (becamePaid)
        {
            await workflow.SendStatusEmailAsync(booking.Id, ct);
        }

        var details = await BookingQueryService.LoadDetailsAsync(db, db.Bookings.IgnoreQueryFilters(), rules, booking.Id, access.IsStaff, ct);
        return GenericResponse<BookingDto>.Ok(details!, "Список туристов сохранён");
    }
}
