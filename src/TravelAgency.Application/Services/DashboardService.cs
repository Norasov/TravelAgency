using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Dashboard;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

/// <summary>Показатели рабочих столов: агрегаты и короткие списки считает база, без постраничного усечения.</summary>
public class DashboardService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IDateTimeProvider clock,
    IOptions<BookingOptions> bookingOptions) : IDashboardService
{
    public async Task<GenericResponse<StaffDashboardDto>> GetStaffAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var tomorrow = today.AddDays(1);
        var start = clock.ToUtc(today);
        var end = clock.ToUtc(tomorrow);
        var tours = db.Bookings.AsNoTracking();
        var stays = db.GuesthouseBookings.AsNoTracking();
        var expiringTours = tours.Where(b => b.Status == BookingStatus.New && b.ExpiresAt >= start && b.ExpiresAt < end);
        var expiringStays = stays.Where(b => b.Status == BookingStatus.New && b.ExpiresAt >= start && b.ExpiresAt < end);
        var departures = db.TourDepartures.AsNoTracking()
            .Where(d => d.StartDate >= today && d.StartDate <= today.AddDays(7) && d.Status != DepartureStatus.Cancelled);
        var debtorLimit = today.AddDays(bookingOptions.Value.DebtorDaysBeforeStart);
        var debtors = db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(b => (b.Status == BookingStatus.New || b.Status == BookingStatus.Confirmed) &&
                        b.PaidAmount < b.TotalAmount && b.TourDeparture!.StartDate >= today && b.TourDeparture.StartDate < debtorLimit);

        var debt = await debtors.GroupBy(_ => 1)
            .Select(g => new { Count = g.Count(), Amount = g.Sum(b => b.TotalAmount - b.PaidAmount) })
            .FirstOrDefaultAsync(ct);
        var expiring = (await TourRows(expiringTours.OrderBy(b => b.ExpiresAt).Take(8)).ToListAsync(ct))
            .Concat(await StayRows(expiringStays.OrderBy(b => b.ExpiresAt).Take(8)).ToListAsync(ct))
            .OrderBy(b => b.ExpiresAt).Take(8).ToList();
        var departuresList = await departures.OrderBy(d => d.StartDate).ThenBy(d => d.Id).Take(8)
            .Select(d => new DashboardDepartureDto
            {
                Id = d.Id, TourTitle = d.Tour!.Title, StartDate = d.StartDate,
                TotalSeats = d.TotalSeats, ReservedSeats = d.ReservedSeats
            }).ToListAsync(ct);
        return GenericResponse<StaffDashboardDto>.Ok(new StaffDashboardDto
        {
            NewTourRequests = await db.TourRequests.CountAsync(r => r.Status == "New", ct),
            NewBookingsToday = await tours.CountAsync(b => b.Status == BookingStatus.New && b.CreatedAt >= start && b.CreatedAt < end, ct)
                + await stays.CountAsync(b => b.Status == BookingStatus.New && b.CreatedAt >= start && b.CreatedAt < end, ct),
            ExpiringToday = await expiringTours.CountAsync(ct) + await expiringStays.CountAsync(ct),
            DeparturesThisWeek = await departures.CountAsync(ct),
            Debtors = debt?.Count ?? 0,
            TotalDebt = debt?.Amount ?? 0,
            ExpiringBookings = expiring,
            Departures = departuresList
        });
    }

    public async Task<GenericResponse<PartnerDashboardDto>> GetPartnerAsync(CancellationToken ct)
    {
        if (currentUser.PartnerId is not { } id ||
            !await db.Partners.AnyAsync(p => p.Id == id && p.Status == PartnerStatus.Approved, ct))
            return GenericResponse<PartnerDashboardDto>.Forbidden();

        var today = clock.Today;
        var from = new DateOnly(today.Year, today.Month, 1);
        var to = from.AddMonths(1);
        var fromUtc = clock.ToUtc(from);
        var toUtc = clock.ToUtc(to);
        var recentUtc = clock.ToUtc(today.AddDays(-7));
        var tours = db.Bookings.AsNoTracking().Where(b => b.TourDeparture!.Tour!.PartnerId == id);
        var stays = db.GuesthouseBookings.AsNoTracking().Where(b => b.Room!.Guesthouse!.PartnerId == id);
        var upcomingTours = tours.Where(b => b.TourDeparture!.StartDate >= today && b.TourDeparture.StartDate <= today.AddDays(14) &&
                                              b.Status != BookingStatus.Cancelled && b.Status != BookingStatus.Expired);
        var upcomingStays = stays.Where(b => b.CheckIn >= today && b.CheckIn <= today.AddDays(14) &&
                                              b.Status != BookingStatus.Cancelled && b.Status != BookingStatus.Expired);
        var recentTours = tours.Where(b => b.CreatedAt >= recentUtc);
        var recentStays = stays.Where(b => b.CreatedAt >= recentUtc);
        var upcoming = (await TourRows(upcomingTours.OrderBy(b => b.TourDeparture!.StartDate).Take(8)).ToListAsync(ct))
            .Concat(await StayRows(upcomingStays.OrderBy(b => b.CheckIn).Take(8)).ToListAsync(ct))
            .OrderBy(b => b.StartDate).Take(8).ToList();
        var recent = (await TourRows(recentTours.OrderByDescending(b => b.CreatedAt).Take(8)).ToListAsync(ct))
            .Concat(await StayRows(recentStays.OrderByDescending(b => b.CreatedAt).Take(8)).ToListAsync(ct))
            .OrderByDescending(b => b.CreatedAt).Take(8).ToList();

        // Те же критерии периода, что в PayoutService.CreateForPeriodAsync: завершение или отмена со штрафом.
        var earnedTours = await tours.Where(b =>
                b.Status == BookingStatus.Completed && b.TourDeparture!.EndDate >= from && b.TourDeparture.EndDate < to ||
                b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0 && b.CancelledAt >= fromUtc && b.CancelledAt < toUtc)
            .SumAsync(b => (decimal?)b.PartnerAmount, ct) ?? 0;
        var earnedStays = await stays.Where(b =>
                b.Status == BookingStatus.Completed && b.CheckOut >= from && b.CheckOut < to ||
                b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0 && b.CancelledAt >= fromUtc && b.CancelledAt < toUtc)
            .SumAsync(b => (decimal?)b.PartnerAmount, ct) ?? 0;
        var lastPayout = await db.PartnerPayouts.AsNoTracking().Where(p => p.PartnerId == id)
            .OrderByDescending(p => p.PeriodFrom).Select(p => new { p.PayoutAmount, p.Status }).FirstOrDefaultAsync(ct);
        return GenericResponse<PartnerDashboardDto>.Ok(new PartnerDashboardDto
        {
            UpcomingTrips = await upcomingTours.CountAsync(ct) + await upcomingStays.CountAsync(ct),
            NewBookings = await recentTours.CountAsync(ct) + await recentStays.CountAsync(ct),
            PendingPayoutAmount = earnedTours + earnedStays,
            LastPayoutAmount = lastPayout?.PayoutAmount,
            LastPayoutStatus = lastPayout?.Status,
            Upcoming = upcoming,
            Recent = recent
        });
    }

    private static IQueryable<DashboardBookingDto> TourRows(IQueryable<Booking> query) => query.Select(b => new DashboardBookingDto
    {
        Id = b.Id, Kind = "Tour", Number = b.Number,
        ClientName = b.Client!.LastName + " " + b.Client.FirstName,
        ObjectTitle = b.TourDeparture!.Tour!.Title,
        StartDate = b.TourDeparture.StartDate, EndDate = b.TourDeparture.EndDate,
        Status = b.Status, Persons = b.AdultsCount + b.ChildrenCount + b.InfantsCount,
        TotalAmount = b.TotalAmount, CreatedAt = b.CreatedAt, ExpiresAt = b.ExpiresAt
    });

    private static IQueryable<DashboardBookingDto> StayRows(IQueryable<GuesthouseBooking> query) => query.Select(b => new DashboardBookingDto
    {
        Id = b.Id, Kind = "Guesthouse", Number = b.Number,
        ClientName = b.Client!.LastName + " " + b.Client.FirstName,
        ObjectTitle = b.Room!.Guesthouse!.Name + ", " + b.Room.Name,
        StartDate = b.CheckIn, EndDate = b.CheckOut,
        Status = b.Status, Persons = b.GuestsCount,
        TotalAmount = b.TotalAmount, CreatedAt = b.CreatedAt, ExpiresAt = b.ExpiresAt
    });
}
