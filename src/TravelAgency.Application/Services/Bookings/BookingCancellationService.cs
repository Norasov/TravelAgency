using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

/// <summary>
/// Отмена брони со штрафом (ФТ-5.7, 6.2, ФТ-9.4) и отмена выезда агентством (ФТ-4.6).
/// Статус, штраф, возврат (Payment Refund) и освобождение мест — в одной транзакции.
/// </summary>
public class BookingCancellationService(
    IAppDbContext db,
    IBookingAccess access,
    BookingRules rules,
    IBookingWorkflow workflow,
    IOptions<PenaltyOptions> penaltyOptions,
    ILogger<BookingCancellationService> logger) : IBookingCancellationService
{
    private readonly PenaltyPolicy _policy = new(penaltyOptions.Value);

    public async Task<GenericResponse<CancelBookingResultDto>> CancelBookingAsync(Guid bookingId, CancelBookingDto dto, CancellationToken ct)
    {
        var booking = await (await access.VisibleBookingsAsync(ct))
            .Include(b => b.TourDeparture)
            .Include(b => b.Payments)
            .FirstOrDefaultAsync(b => b.Id == bookingId, ct);
        if (booking is null)
        {
            return GenericResponse<CancelBookingResultDto>.NotFound("Бронь не найдена");
        }
        if (!BookingStateMachine.CanTransition(booking.Status, BookingStatus.Cancelled))
        {
            return GenericResponse<CancelBookingResultDto>.Conflict($"Бронь в статусе {booking.Status} отменить нельзя");
        }

        var daysBefore = rules.DaysBefore(booking.TourDeparture!.StartDate);
        // Бронь в статусе New отменяется без штрафа (6.2).
        var result = _policy.Calculate(PenaltyKind.Foreign, daysBefore, booking.TotalAmount, booking.PaidAmount,
            noPenalty: booking.Status == BookingStatus.New);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var who = access.IsStaff ? "менеджером" : "клиентом";
        ApplyCancellation(booking, result, dto.Reason,
            $"Отмена {who}: штраф {result.Percent}% = {result.Penalty}, возврат {result.Refund}");
        await workflow.ReleaseSeatsAsync(booking.TourDepartureId, booking.SeatsCount, ct);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Бронь {BookingNumber} отменена {Who}: за {Days} дн., штраф {Penalty}, возврат {Refund}",
            booking.Number, who, daysBefore, result.Penalty, result.Refund);
        await workflow.SendStatusEmailAsync(booking.Id, ct);

        return GenericResponse<CancelBookingResultDto>.Ok(new CancelBookingResultDto
        {
            Id = booking.Id,
            Number = booking.Number,
            Status = booking.Status,
            DaysBeforeStart = daysBefore,
            PenaltyPercent = result.Percent,
            PenaltyAmount = result.Penalty,
            PaidAmount = booking.PaidAmount,
            RefundAmount = result.Refund
        }, "Бронь отменена");
    }

    public async Task<GenericResponse<DepartureDto>> CancelDepartureAsync(Guid departureId, CancelDepartureDto dto, CancellationToken ct)
    {
        var departure = await db.TourDepartures.AsNoTracking().FirstOrDefaultAsync(d => d.Id == departureId, ct);
        if (departure is null)
        {
            return GenericResponse<DepartureDto>.NotFound("Выезд не найден");
        }
        if (departure.Status is not (DepartureStatus.Open or DepartureStatus.Closed))
        {
            return GenericResponse<DepartureDto>.Conflict($"Выезд в статусе {departure.Status} отменить нельзя");
        }

        var cancelled = await CancelDepartureCoreAsync(departureId, dto.Reason, access.UserId, ct);

        var result = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == departureId)
            .Select(d => new DepartureDto
            {
                Id = d.Id, TourId = d.TourId, TourTitle = d.Tour!.Title, StartDate = d.StartDate, EndDate = d.EndDate,
                TotalSeats = d.TotalSeats, ReservedSeats = d.ReservedSeats, FreeSeats = d.TotalSeats - d.ReservedSeats,
                SeasonCoefficient = d.SeasonCoefficient, Status = d.Status, PriceFrom = d.Tour.BasePrice * d.SeasonCoefficient
            })
            .FirstAsync(ct);
        result.PriceFrom = Money.Round(result.PriceFrom);
        return GenericResponse<DepartureDto>.Ok(result, $"Выезд отменён, отменено броней: {cancelled}");
    }

    public Task<int> CancelDepartureBySystemAsync(Guid departureId, string reason, CancellationToken ct) =>
        CancelDepartureCoreAsync(departureId, reason, null, ct);

    /// <summary>Все активные брони → Cancelled без штрафа, возврат всего оплаченного, выезд → Cancelled.</summary>
    private async Task<int> CancelDepartureCoreAsync(Guid departureId, string reason, Guid? userId, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var bookings = await db.Bookings.IgnoreQueryFilters()
            .Include(b => b.Payments)
            .Where(b => b.TourDepartureId == departureId && BookingStateMachine.Active.Contains(b.Status))
            .ToListAsync(ct);

        foreach (var booking in bookings)
        {
            var result = new PenaltyResult(0m, 0m, booking.PaidAmount);
            ApplyCancellation(booking, result, $"Выезд отменён агентством: {reason}",
                $"Отмена выезда агентством: без штрафа, возврат {result.Refund}", userId);
        }

        await db.TourDepartures
            .Where(d => d.Id == departureId)
            .ExecuteUpdateAsync(s => s
                .SetProperty(d => d.Status, DepartureStatus.Cancelled)
                .SetProperty(d => d.ReservedSeats, 0), ct);

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Выезд {DepartureId} отменён: {Reason}; отменено броней {Count}", departureId, reason, bookings.Count);
        foreach (var booking in bookings)
        {
            await workflow.SendStatusEmailAsync(booking.Id, ct);
        }
        return bookings.Count;
    }

    private void ApplyCancellation(Booking booking, PenaltyResult result, string reason, string historyComment, Guid? userId = null)
    {
        workflow.ChangeStatus(booking, BookingStatus.Cancelled, historyComment, userId ?? access.UserId);
        booking.PenaltyAmount = result.Penalty;
        // Доли от штрафа (12.6); при отмене агентством или партнёром штраф 0 — обе доли 0.
        (booking.CommissionAmount, booking.PartnerAmount) = Commission.Split(result.Penalty, booking.CommissionPercent);
        booking.CancelReason = reason;

        if (result.Refund > 0)
        {
            // ФТ-7.4: возврат = оплачено − штраф, создаётся Payment с типом Refund.
            var method = booking.Payments.Where(p => p.Type == PaymentType.Payment)
                .OrderByDescending(p => p.PaidAt).Select(p => (PaymentMethod?)p.Method).FirstOrDefault() ?? PaymentMethod.Cash;
            db.Payments.Add(new Payment
            {
                Id = Guid.NewGuid(),
                BookingId = booking.Id,
                Type = PaymentType.Refund,
                Method = method,
                Amount = result.Refund,
                PaidAt = rules.UtcNow,
                UserId = userId ?? access.UserId,
                Comment = "Возврат при отмене брони"
            });
        }
    }
}
