using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Reports;
using TravelAgency.Application.Identity;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

/// <summary>
/// Отчёты 4.8. Всё считается в БД: GroupBy + Sum/Count, Join, GroupJoin (left join для менеджеров без продаж).
/// Период — даты по часовому поясу агентства, переводятся в UTC-границы.
/// </summary>
public class ReportService(IAppDbContext db, IDateTimeProvider clock, IOptions<BookingOptions> bookingOptions) : IReportService
{
    private static readonly BookingStatus[] Sold = [BookingStatus.Confirmed, BookingStatus.Paid, BookingStatus.Completed];

    public async Task<GenericResponse<SalesReportDto>> GetSalesAsync(ReportPeriod period, CancellationToken ct)
    {
        var (from, to, fromUtc, toUtc) = Resolve(period);
        if (from > to)
        {
            return GenericResponse<SalesReportDto>.Fail("Дата «с» позже даты «по»");
        }

        var created = db.Bookings.IgnoreQueryFilters().AsNoTracking().Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtc);

        var byStatus = await created
            .GroupBy(b => b.Status)
            .Select(g => new
            {
                Status = g.Key,
                Count = g.Count(),
                Tourists = g.Sum(b => b.AdultsCount + b.ChildrenCount + b.InfantsCount),
                Total = g.Sum(b => b.TotalAmount),
                Penalty = g.Sum(b => b.PenaltyAmount)
            })
            .ToListAsync(ct);

        var payments = await db.Payments.AsNoTracking()
            .Where(p => p.BookingId != null && p.PaidAt >= fromUtc && p.PaidAt < toUtc)
            .GroupBy(p => p.Type)
            .Select(g => new { Type = g.Key, Sum = g.Sum(p => p.Amount) })
            .ToListAsync(ct);

        var sold = byStatus.Where(s => Sold.Contains(s.Status)).ToList();
        var received = payments.Where(p => p.Type == PaymentType.Payment).Sum(p => p.Sum);
        var refunds = payments.Where(p => p.Type == PaymentType.Refund).Sum(p => p.Sum);
        return GenericResponse<SalesReportDto>.Ok(new SalesReportDto
        {
            From = from,
            To = to,
            BookingsCount = sold.Sum(s => s.Count),
            TouristsCount = sold.Sum(s => s.Tourists),
            Revenue = sold.Sum(s => s.Total) + byStatus.Where(s => s.Status == BookingStatus.Cancelled).Sum(s => s.Penalty),
            CancellationsCount = byStatus.Where(s => s.Status == BookingStatus.Cancelled).Sum(s => s.Count),
            ExpiredCount = byStatus.Where(s => s.Status == BookingStatus.Expired).Sum(s => s.Count),
            PaymentsReceived = received - refunds,
            RefundsPaid = refunds,
            ByStatus = byStatus.OrderBy(s => s.Status).Select(s => new StatusCountDto { Status = s.Status, Count = s.Count }).ToList()
        });
    }

    public async Task<GenericResponse<TopReportDto>> GetTopAsync(ReportPeriod period, CancellationToken ct)
    {
        var (from, to, fromUtc, toUtc) = Resolve(period);
        if (from > to)
        {
            return GenericResponse<TopReportDto>.Fail("Дата «с» позже даты «по»");
        }

        var sold = db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtc && Sold.Contains(b.Status));

        // Join: бронь → выезд → тур → направление, затем GroupBy.
        var rows = from b in sold
                   join d in db.TourDepartures on b.TourDepartureId equals d.Id
                   join t in db.Tours on d.TourId equals t.Id
                   join dest in db.Destinations on t.DestinationId equals dest.Id
                   select new { b.TotalAmount, TourId = t.Id, t.Title, DestinationId = dest.Id, DestinationName = dest.Name };

        var destinations = await rows
            .GroupBy(r => new { r.DestinationId, r.DestinationName })
            .Select(g => new TopItemDto { Id = g.Key.DestinationId, Name = g.Key.DestinationName, BookingsCount = g.Count(), Revenue = g.Sum(r => r.TotalAmount) })
            .ToListAsync(ct);
        var tours = await rows
            .GroupBy(r => new { r.TourId, r.Title })
            .Select(g => new TopItemDto { Id = g.Key.TourId, Name = g.Key.Title, BookingsCount = g.Count(), Revenue = g.Sum(r => r.TotalAmount) })
            .ToListAsync(ct);

        return GenericResponse<TopReportDto>.Ok(new TopReportDto
        {
            From = from,
            To = to,
            DestinationsByBookings = destinations.OrderByDescending(x => x.BookingsCount).ThenByDescending(x => x.Revenue).Take(10).ToList(),
            DestinationsByRevenue = destinations.OrderByDescending(x => x.Revenue).ThenByDescending(x => x.BookingsCount).Take(10).ToList(),
            ToursByBookings = tours.OrderByDescending(x => x.BookingsCount).ThenByDescending(x => x.Revenue).Take(10).ToList(),
            ToursByRevenue = tours.OrderByDescending(x => x.Revenue).ThenByDescending(x => x.BookingsCount).Take(10).ToList()
        });
    }

    public async Task<GenericResponse<List<ManagerSalesDto>>> GetManagersAsync(ReportPeriod period, CancellationToken ct)
    {
        var (from, to, fromUtc, toUtc) = Resolve(period);
        if (from > to)
        {
            return GenericResponse<List<ManagerSalesDto>>.Fail("Дата «с» позже даты «по»");
        }

        var managers = from u in db.Users
                       join ur in db.UserRoles on u.Id equals ur.UserId
                       join r in db.Roles on ur.RoleId equals r.Id
                       where r.Name == Roles.Manager
                       select u;

        var sold = db.Bookings.IgnoreQueryFilters()
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtc && Sold.Contains(b.Status) && b.ManagerId != null);

        // GroupJoin + DefaultIfEmpty: менеджер без продаж тоже попадает в отчёт.
        var result = await (from m in managers
                            join b in sold on m.Id equals b.ManagerId into mb
                            from b in mb.DefaultIfEmpty()
                            group b by new { m.Id, m.FullName, m.Email } into g
                            select new ManagerSalesDto
                            {
                                ManagerId = g.Key.Id,
                                FullName = g.Key.FullName,
                                Email = g.Key.Email,
                                BookingsCount = g.Count(x => x != null),
                                Revenue = g.Sum(x => x != null ? x.TotalAmount : 0m)
                            })
            .AsNoTracking()
            .ToListAsync(ct);

        return GenericResponse<List<ManagerSalesDto>>.Ok(result.OrderByDescending(r => r.Revenue).ThenBy(r => r.FullName).ToList());
    }

    public async Task<GenericResponse<List<OccupancyDto>>> GetOccupancyAsync(OccupancyQuery query, CancellationToken ct)
    {
        var today = clock.Today;
        var until = today.AddDays(query.Days);
        var rows = await db.TourDepartures.AsNoTracking()
            .Where(d => d.StartDate >= today && d.StartDate <= until && d.Status != DepartureStatus.Cancelled)
            .OrderBy(d => d.StartDate).ThenBy(d => d.Tour!.Title)
            .Select(d => new OccupancyDto
            {
                DepartureId = d.Id,
                TourTitle = d.Tour!.Title,
                DestinationName = d.Tour.Destination!.Name,
                StartDate = d.StartDate,
                Status = d.Status,
                TotalSeats = d.TotalSeats,
                ReservedSeats = d.ReservedSeats,
                FreeSeats = d.TotalSeats - d.ReservedSeats
            })
            .ToListAsync(ct);
        foreach (var row in rows)
        {
            row.LoadPercent = row.TotalSeats == 0 ? 0 : decimal.Round(row.ReservedSeats * 100m / row.TotalSeats, 1, MidpointRounding.AwayFromZero);
        }
        return GenericResponse<List<OccupancyDto>>.Ok(rows);
    }

    public async Task<GenericResponse<List<DebtorDto>>> GetDebtorsAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var limit = today.AddDays(bookingOptions.Value.DebtorDaysBeforeStart);
        var rows = await db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(b => (b.Status == BookingStatus.New || b.Status == BookingStatus.Confirmed) &&
                        b.PaidAmount < b.TotalAmount &&
                        b.TourDeparture!.StartDate >= today && b.TourDeparture.StartDate < limit)
            .OrderBy(b => b.TourDeparture!.StartDate).ThenByDescending(b => b.TotalAmount - b.PaidAmount)
            .Select(b => new DebtorDto
            {
                BookingId = b.Id,
                Number = b.Number,
                Status = b.Status,
                ClientId = b.ClientId,
                ClientName = b.Client!.LastName + " " + b.Client.FirstName,
                Phone = b.Client.Phone,
                TourTitle = b.TourDeparture!.Tour!.Title,
                StartDate = b.TourDeparture.StartDate,
                DaysLeft = b.TourDeparture.StartDate.DayNumber - today.DayNumber,
                TotalAmount = b.TotalAmount,
                PaidAmount = b.PaidAmount,
                Debt = b.TotalAmount - b.PaidAmount
            })
            .ToListAsync(ct);
        return GenericResponse<List<DebtorDto>>.Ok(rows);
    }

    /// <summary>Пустой период — последние 30 дней. Границы: [From 00:00, To+1 00:00) по Asia/Dushanbe в UTC.</summary>
    private (DateOnly From, DateOnly To, DateTime FromUtc, DateTime ToUtc) Resolve(ReportPeriod period)
    {
        var to = period.To ?? clock.Today;
        var from = period.From ?? to.AddDays(-29);
        return (from, to, clock.ToUtc(from), clock.ToUtc(to.AddDays(1)));
    }
}
