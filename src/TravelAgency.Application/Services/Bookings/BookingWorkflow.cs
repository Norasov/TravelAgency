using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Common;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Notifications;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

public class BookingWorkflow(
    IAppDbContext db,
    IDateTimeProvider clock,
    INotificationService notifications,
    IPhoneNumberService phones,
    ILogger<BookingWorkflow> logger) : IBookingWorkflow
{
    public async Task<bool> ReserveSeatsAsync(Guid departureId, int seats, CancellationToken ct)
    {
        if (seats <= 0)
        {
            return true;
        }
        var updated = await db.TourDepartures
            .Where(d => d.Id == departureId && d.Status == DepartureStatus.Open && d.ReservedSeats + seats <= d.TotalSeats)
            .ExecuteUpdateAsync(s => s.SetProperty(d => d.ReservedSeats, d => d.ReservedSeats + seats), ct);
        if (updated == 0)
        {
            logger.LogWarning("Не хватило мест на выезде {DepartureId}: запрошено {Seats}", departureId, seats);
        }
        return updated == 1;
    }

    public async Task ReleaseSeatsAsync(Guid departureId, int seats, CancellationToken ct)
    {
        if (seats <= 0)
        {
            return;
        }
        await db.TourDepartures
            .Where(d => d.Id == departureId)
            .ExecuteUpdateAsync(s => s.SetProperty(d => d.ReservedSeats, d => d.ReservedSeats - seats > 0 ? d.ReservedSeats - seats : 0), ct);
    }

    public bool ChangeStatus(Booking booking, BookingStatus to, string? comment, Guid? userId)
    {
        var from = booking.Status;
        if (!BookingStateMachine.CanTransition(from, to))
        {
            logger.LogWarning("Запрещённый переход брони {BookingNumber}: {From} → {To}", booking.Number, from, to);
            return false;
        }

        var now = clock.UtcNow;
        booking.Status = to;
        if (to == BookingStatus.Confirmed || (to == BookingStatus.Paid && booking.ConfirmedAt is null))
        {
            booking.ConfirmedAt = now;
        }
        if (to is BookingStatus.Cancelled or BookingStatus.Expired)
        {
            booking.CancelledAt = now;
        }

        db.BookingStatusHistory.Add(new BookingStatusHistory
        {
            Id = Guid.NewGuid(),
            BookingId = booking.Id,
            FromStatus = from,
            ToStatus = to,
            ChangedAt = now,
            UserId = userId,
            Comment = comment
        });
        logger.LogInformation("Бронь {BookingNumber}: статус {From} → {To}", booking.Number, from, to);
        return true;
    }

    public async Task SendStatusEmailAsync(Guid bookingId, CancellationToken ct)
    {
        var b = await db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(x => x.Id == bookingId)
            .Select(x => new
            {
                x.Status, x.Number, x.TotalAmount, x.PaidAmount, x.PrepaymentAmount, x.PenaltyAmount, x.ExpiresAt, x.CancelReason,
                x.Client!.Email, ClientName = x.Client.FirstName + " " + x.Client.LastName, x.Client.PreferredLanguage,
                // ФТ-14.7: письмо на языке аккаунта клиента; без перевода — русское название.
                Title = x.Client.PreferredLanguage == AppLanguage.Tajik && x.TourDeparture!.Tour!.TitleTg != null
                    ? x.TourDeparture!.Tour!.TitleTg : x.Client.PreferredLanguage == AppLanguage.English && x.TourDeparture!.Tour!.TitleEn != null
                    ? x.TourDeparture!.Tour!.TitleEn : x.TourDeparture!.Tour!.Title,
                x.TourDeparture.StartDate, x.TourDeparture.EndDate,
                x.TourDeparture.Tour.MeetingPoint,
                GuidePhone = x.TourDeparture.Tour.Partner != null ? x.TourDeparture.Tour.Partner.Phone : null
            })
            .FirstOrDefaultAsync(ct);
        if (b is null)
        {
            return;
        }

        var info = new BookingEmailInfo(b.Email, b.ClientName, b.Number, b.Title, b.StartDate, b.EndDate,
            b.TotalAmount, b.PaidAmount, b.PrepaymentAmount, b.ExpiresAt, Language: b.PreferredLanguage);
        switch (b.Status)
        {
            case BookingStatus.New:
                await notifications.BookingCreatedAsync(info, ct);
                break;
            case BookingStatus.Confirmed:
                await notifications.BookingConfirmedAsync(info, ct);
                break;
            case BookingStatus.Paid:
                // ФТ-12.7: место сбора и телефон гида — только после полной оплаты.
                var extra = string.Join("\n", new[]
                {
                    b.MeetingPoint is null ? null : info.IsEnglish ? $"Meeting point: {b.MeetingPoint}." : info.IsTajik ? $"Ҷойи ҷамъшавӣ: {b.MeetingPoint}." : $"Место сбора: {b.MeetingPoint}.",
                    b.GuidePhone is null ? null : info.IsEnglish
                        ? $"Guide phone: {phones.Format(b.GuidePhone)}."
                        : info.IsTajik ? $"Телефони роҳбалад: {phones.Format(b.GuidePhone)}." : $"Телефон гида: {phones.Format(b.GuidePhone)}."
                }.Where(s => s is not null));
                await notifications.BookingPaidAsync(info, extra.Length == 0 ? null : extra, ct);
                break;
            case BookingStatus.Cancelled:
                await notifications.BookingCancelledAsync(info, b.PenaltyAmount,
                    Math.Max(b.PaidAmount - b.PenaltyAmount, 0), b.CancelReason ?? "—", ct);
                break;
        }
    }
}
