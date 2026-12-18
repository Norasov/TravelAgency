using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Application.Features.Tours;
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
    ICurrentUser currentUser,
    INotificationService notifications,
    IOptions<PenaltyOptions> penaltyOptions,
    IOptions<LocalizationOptions> localization,
    ILogger<BookingCancellationService> logger) : IBookingCancellationService
{
    private readonly PenaltyPolicy _policy = new(penaltyOptions.Value);
    private readonly string _home = localization.Value.HomeCountry;

    /// <summary>Предварительный расчёт без записи в БД; право доступа и правила те же, что у отмены.</summary>
    public async Task<GenericResponse<CancelBookingResultDto>> PreviewCancelAsync(Guid bookingId, CancellationToken ct)
    {
        var booking = await (await access.VisibleBookingsAsync(ct))
            .AsNoTracking()
            .Include(b => b.TourDeparture)
            .FirstOrDefaultAsync(b => b.Id == bookingId, ct);
        if (booking is null)
            return GenericResponse<CancelBookingResultDto>.NotFound("Бронь не найдена");
        if (!BookingStateMachine.CanTransition(booking.Status, BookingStatus.Cancelled))
            return GenericResponse<CancelBookingResultDto>.Conflict($"Бронь в статусе {booking.Status} отменить нельзя");

        var daysBefore = rules.DaysBefore(booking.TourDeparture!.StartDate);
        var isDomestic = await db.Tours.Where(t => t.Id == booking.TourDeparture.TourId)
            .AnyAsync(TourRules.Domestic(_home), ct);
        var result = _policy.Calculate(isDomestic ? PenaltyKind.Domestic : PenaltyKind.Foreign,
            daysBefore, booking.TotalAmount, booking.PaidAmount, noPenalty: booking.Status == BookingStatus.New);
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
        });
    }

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
        // Таблица штрафов: внутренний тур — Penalties:Domestic (ФТ-12.6), иначе Foreign (6.2).
        var isDomestic = await db.Tours.Where(t => t.Id == booking.TourDeparture.TourId).AnyAsync(TourRules.Domestic(_home), ct);
        // Бронь в статусе New отменяется без штрафа (6.2).
        var result = _policy.Calculate(isDomestic ? PenaltyKind.Domestic : PenaltyKind.Foreign, daysBefore, booking.TotalAmount, booking.PaidAmount,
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
        var departure = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == departureId)
            .Select(d => new { d.Status, d.Tour!.PartnerId })
            .FirstOrDefaultAsync(ct);
        // Партнёр отменяет только свой выезд (DECISIONS п. 23); чужой — 404.
        if (departure is null || (!currentUser.IsStaff && (departure.PartnerId is null || departure.PartnerId != currentUser.PartnerId)))
        {
            return GenericResponse<DepartureDto>.NotFound("Выезд не найден");
        }
        if (departure.Status is not (DepartureStatus.Open or DepartureStatus.Closed))
        {
            return GenericResponse<DepartureDto>.Conflict($"Выезд в статусе {departure.Status} отменить нельзя");
        }

        var who = currentUser.IsStaff ? "агентством" : "партнёром";
        var cancelled = await CancelDepartureCoreAsync(departureId, dto.Reason, who, access.UserId, ct);

        var result = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == departureId)
            .Select(d => new DepartureDto
            {
                Id = d.Id, TourId = d.TourId, TourTitle = d.Tour!.Title, StartDate = d.StartDate, EndDate = d.EndDate,
                TotalSeats = d.TotalSeats, ReservedSeats = d.ReservedSeats, FreeSeats = d.TotalSeats - d.ReservedSeats,
                SeasonCoefficient = d.SeasonCoefficient, Status = d.Status, PriceFrom = d.Tour.BasePrice * d.Tour.Currency!.RateToTjs * d.SeasonCoefficient
            })
            .FirstAsync(ct);
        result.PriceFrom = Money.Round(result.PriceFrom);
        return GenericResponse<DepartureDto>.Ok(result, $"Выезд отменён, отменено броней: {cancelled}");
    }

    public Task<int> CancelDepartureBySystemAsync(Guid departureId, string reason, CancellationToken ct) =>
        CancelDepartureCoreAsync(departureId, reason, "агентством", null, ct);

    /// <summary>
    /// Все активные брони → Cancelled без штрафа, возврат всего оплаченного, выезд → Cancelled (ФТ-4.6).
    /// Доли агентства и партнёра — 0: штрафа нет (12.6). Письма клиентам и партнёру (ФТ-12.5).
    /// </summary>
    private async Task<int> CancelDepartureCoreAsync(Guid departureId, string reason, string who, Guid? userId, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var bookings = await db.Bookings.IgnoreQueryFilters()
            .Include(b => b.Payments)
            .Where(b => b.TourDepartureId == departureId && BookingStateMachine.Active.Contains(b.Status))
            .ToListAsync(ct);

        foreach (var booking in bookings)
        {
            var result = new PenaltyResult(0m, 0m, booking.PaidAmount);
            ApplyCancellation(booking, result, $"Выезд отменён {who}: {reason}",
                $"Отмена выезда {who} ({reason}): без штрафа, возврат {result.Refund}", userId);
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

        var partner = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == departureId && d.Tour!.PartnerId != null)
            .Select(d => new
            {
                Email = db.Users.Where(u => u.Id == d.Tour!.Partner!.UserId).Select(u => u.Email).FirstOrDefault(),
                d.Tour!.Title, d.StartDate
            })
            .FirstOrDefaultAsync(ct);
        if (partner is not null)
        {
            await notifications.SendAsync(partner.Email, $"Выезд «{partner.Title}» {partner.StartDate:dd.MM.yyyy} отменён",
                $"Выезд тура «{partner.Title}» на {partner.StartDate:dd.MM.yyyy} отменён {who}. Причина: {reason}.\n" +
                $"Отменено броней: {bookings.Count}. Клиентам возвращена вся оплата.", ct);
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
