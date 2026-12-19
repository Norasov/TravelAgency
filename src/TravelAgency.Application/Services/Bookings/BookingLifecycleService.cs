using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Common;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Notifications;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

/// <summary>
/// Переходы статусов по времени. Каждая бронь меняется условным UPDATE (статус проверяется в WHERE),
/// поэтому задача не перезапишет бронь, которую в этот момент оплатили или отменили.
/// </summary>
public class BookingLifecycleService(
    IAppDbContext db,
    IDateTimeProvider clock,
    IBookingWorkflow workflow,
    INotificationService notifications,
    IBookingCancellationService cancellation,
    IGuesthouseBookingService guesthouseBookings,
    IOptions<BookingOptions> bookingOptions,
    IOptions<LocalizationOptions> localization,
    ILogger<BookingLifecycleService> logger) : IBookingLifecycleService
{
    private readonly BookingOptions _options = bookingOptions.Value;
    private readonly string _home = localization.Value.HomeCountry;

    public async Task<int> ExpireOverdueAsync(CancellationToken ct)
    {
        var now = clock.UtcNow;
        var overdue = await db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(b => b.Status == BookingStatus.New && b.ExpiresAt < now)
            .Select(b => new { b.Id, b.Number, b.TourDepartureId, Seats = b.AdultsCount + b.ChildrenCount })
            .ToListAsync(ct);

        var count = 0;
        foreach (var booking in overdue)
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var updated = await db.Bookings.IgnoreQueryFilters()
                .Where(b => b.Id == booking.Id && b.Status == BookingStatus.New && b.ExpiresAt < now)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(b => b.Status, BookingStatus.Expired)
                    .SetProperty(b => b.CancelledAt, now), ct);
            if (updated == 0)
            {
                await transaction.RollbackAsync(ct);
                continue;
            }

            await workflow.ReleaseSeatsAsync(booking.TourDepartureId, booking.Seats, ct);
            AddHistory(booking.Id, BookingStatus.New, BookingStatus.Expired, now, "Предоплата не внесена в срок");
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            logger.LogInformation("Бронь {BookingNumber} аннулирована: срок предоплаты истёк", booking.Number);
            count++;
        }
        // ФТ-13.7: брони гостевых домов истекают через 24 часа тем же фоновым процессом.
        return count + await guesthouseBookings.ExpireOverdueAsync(ct);
    }

    public async Task<int> CompleteFinishedAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var now = clock.UtcNow;
        var finished = await db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(b => b.Status == BookingStatus.Paid && b.TourDeparture!.EndDate < today)
            .Select(b => b.Id)
            .ToListAsync(ct);

        var count = 0;
        foreach (var id in finished)
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var updated = await db.Bookings.IgnoreQueryFilters()
                .Where(b => b.Id == id && b.Status == BookingStatus.Paid)
                .ExecuteUpdateAsync(s => s.SetProperty(b => b.Status, BookingStatus.Completed), ct);
            if (updated == 0)
            {
                await transaction.RollbackAsync(ct);
                continue;
            }
            AddHistory(id, BookingStatus.Paid, BookingStatus.Completed, now, "Поездка состоялась");
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            count++;
        }
        // ФТ-13.9: запрос BookingCompletionJob расширен на GuesthouseBookings.
        return count + await guesthouseBookings.CompleteFinishedAsync(ct);
    }

    public async Task<DepartureStatusResult> UpdateDepartureStatusesAsync(CancellationToken ct)
    {
        var today = clock.Today;
        // «За 3 дня до начала» бронь уже невозможна (DECISIONS п. 20): выезд закрывается, когда дней меньше минимума.
        // Для внутренних туров минимум — Booking:DomesticMinDaysBeforeStart (ФТ-12.4).
        var closeBefore = today.AddDays(_options.MinDaysBeforeStart);
        var closeBeforeDomestic = today.AddDays(_options.DomesticMinDaysBeforeStart);
        var home = _home;

        var completed = await db.TourDepartures
            .Where(d => (d.Status == DepartureStatus.Open || d.Status == DepartureStatus.Closed) && d.EndDate < today)
            .ExecuteUpdateAsync(s => s.SetProperty(d => d.Status, DepartureStatus.Completed), ct);

        // ФТ-12.5: недобор до MinParticipants за 2 дня до выезда — отмена по сценарию ФТ-4.6.
        var groupCheckLimit = today.AddDays(_options.MinGroupCheckDays);
        var underfilled = await db.TourDepartures.AsNoTracking()
            .Where(d => (d.Status == DepartureStatus.Open || d.Status == DepartureStatus.Closed) &&
                        d.StartDate >= today && d.StartDate <= groupCheckLimit &&
                        d.Tour!.MinParticipants > 0 && d.ReservedSeats < d.Tour.MinParticipants)
            .Select(d => new { d.Id, d.ReservedSeats, d.Tour!.MinParticipants })
            .ToListAsync(ct);
        foreach (var departure in underfilled)
        {
            await cancellation.CancelDepartureBySystemAsync(departure.Id,
                $"не набрана минимальная группа: {departure.ReservedSeats} из {departure.MinParticipants}", ct);
        }

        var closed = await db.TourDepartures
            .Where(d => d.Status == DepartureStatus.Open &&
                        (d.Tour!.Destination!.Country!.Name == home ? d.StartDate < closeBeforeDomestic : d.StartDate < closeBefore))
            .ExecuteUpdateAsync(s => s.SetProperty(d => d.Status, DepartureStatus.Closed), ct);

        return new DepartureStatusResult(closed, completed, underfilled.Count);
    }

    public async Task<int> SendDebtorRemindersAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var limit = today.AddDays(_options.DebtorDaysBeforeStart);
        var debtors = await db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(b => (b.Status == BookingStatus.New || b.Status == BookingStatus.Confirmed) &&
                        b.PaidAmount < b.TotalAmount &&
                        b.TourDeparture!.StartDate >= today && b.TourDeparture.StartDate < limit)
            .Select(b => new BookingEmailInfo(
                b.Client!.Email, b.Client.FirstName + " " + b.Client.LastName, b.Number,
                b.Client.PreferredLanguage == AppLanguage.Tajik && b.TourDeparture!.Tour!.TitleTg != null
                    ? b.TourDeparture!.Tour!.TitleTg : b.Client.PreferredLanguage == AppLanguage.English && b.TourDeparture!.Tour!.TitleEn != null
                    ? b.TourDeparture!.Tour!.TitleEn : b.TourDeparture!.Tour!.Title,
                b.TourDeparture.StartDate, b.TourDeparture.EndDate, b.TotalAmount, b.PaidAmount, b.PrepaymentAmount, b.ExpiresAt,
                false, b.Client.PreferredLanguage))
            .ToListAsync(ct);

        foreach (var info in debtors)
        {
            await notifications.PaymentReminderAsync(info, ct);
        }
        return debtors.Count;
    }

    private void AddHistory(Guid bookingId, BookingStatus from, BookingStatus to, DateTime at, string comment) =>
        db.BookingStatusHistory.Add(new BookingStatusHistory
        {
            Id = Guid.NewGuid(),
            BookingId = bookingId,
            FromStatus = from,
            ToStatus = to,
            ChangedAt = at,
            UserId = null,
            Comment = comment
        });
}
