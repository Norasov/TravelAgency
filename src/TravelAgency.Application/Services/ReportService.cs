using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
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
public class ReportService(IAppDbContext db, IDateTimeProvider clock, IOptions<BookingOptions> bookingOptions,
    IOptions<LocalizationOptions> localization) : IReportService
{
    private static readonly BookingStatus[] Sold = [BookingStatus.Confirmed, BookingStatus.Paid, BookingStatus.Completed];
    private readonly string _home = localization.Value.HomeCountry;

    /// <summary>
    /// ФТ-8.6. Партнёры за период — по правилу выручки отчёта продаж (DECISIONS п. 37): брони туров и гостевых домов,
    /// созданные в периоде, в статусах Confirmed/Paid/Completed (Total) и отменённые со штрафом (Penalty).
    /// Доли — зафиксированные в бронях CommissionAmount / PartnerAmount. Коррелированные подзапросы дают left join:
    /// партнёр без продаж тоже в отчёте с нулями.
    /// </summary>
    public async Task<GenericResponse<List<PartnerReportItemDto>>> GetPartnersAsync(ReportPeriod period, CancellationToken ct)
    {
        var (from, to, fromUtc, toUtc) = Resolve(period);
        if (from > to)
        {
            return GenericResponse<List<PartnerReportItemDto>>.Fail("Дата «с» позже даты «по»");
        }
        var tours = db.Bookings.IgnoreQueryFilters()
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtc &&
                        (Sold.Contains(b.Status) || (b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0)));
        var houses = db.GuesthouseBookings
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtc &&
                        (Sold.Contains(b.Status) || (b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0)));

        var items = await db.Partners.AsNoTracking()
            .OrderBy(p => p.CompanyName)
            .Select(p => new PartnerReportItemDto
            {
                PartnerId = p.Id,
                CompanyName = p.CompanyName,
                Type = p.Type,
                Status = p.Status,
                CommissionPercent = p.CommissionPercent,
                BookingsCount = tours.Count(b => b.TourDeparture!.Tour!.PartnerId == p.Id) +
                                houses.Count(b => b.Room!.Guesthouse!.PartnerId == p.Id),
                Revenue = tours.Where(b => b.TourDeparture!.Tour!.PartnerId == p.Id)
                              .Sum(b => b.Status == BookingStatus.Cancelled ? b.PenaltyAmount : b.TotalAmount) +
                          houses.Where(b => b.Room!.Guesthouse!.PartnerId == p.Id)
                              .Sum(b => b.Status == BookingStatus.Cancelled ? b.PenaltyAmount : b.TotalAmount),
                CommissionAmount = tours.Where(b => b.TourDeparture!.Tour!.PartnerId == p.Id).Sum(b => b.CommissionAmount) +
                                   houses.Where(b => b.Room!.Guesthouse!.PartnerId == p.Id).Sum(b => b.CommissionAmount),
                PartnerAmount = tours.Where(b => b.TourDeparture!.Tour!.PartnerId == p.Id).Sum(b => b.PartnerAmount) +
                                houses.Where(b => b.Room!.Guesthouse!.PartnerId == p.Id).Sum(b => b.PartnerAmount)
            })
            .ToListAsync(ct);
        return GenericResponse<List<PartnerReportItemDto>>.Ok(items);
    }

    /// <summary>
    /// ФТ-8.7. Загрузка гостевых домов: занятые комнато-ночи (Σ BookedCount за даты периода) к общему числу
    /// (Σ Quantity активных комнат × дней). Закрытые даты показаны отдельно. Период по умолчанию — 30 дней вперёд.
    /// </summary>
    public async Task<GenericResponse<GuesthouseOccupancyReportDto>> GetGuesthouseOccupancyAsync(ReportPeriod period, CancellationToken ct)
    {
        var from = period.From ?? clock.Today;
        var to = period.To ?? from.AddDays(29);
        if (from > to)
        {
            return GenericResponse<GuesthouseOccupancyReportDto>.Fail("Дата «с» позже даты «по»");
        }
        if (to.DayNumber - from.DayNumber > 365)
        {
            return GenericResponse<GuesthouseOccupancyReportDto>.Fail("Период отчёта — не больше года");
        }
        var days = to.DayNumber - from.DayNumber + 1;

        var houses = await db.Guesthouses.AsNoTracking()
            .Where(g => g.IsActive && g.ModerationStatus == ModerationStatus.Approved)
            .OrderBy(g => g.Destination!.Name).ThenBy(g => g.Name)
            .Select(g => new GuesthouseOccupancyDto
            {
                GuesthouseId = g.Id,
                Name = g.Name,
                DestinationId = g.DestinationId,
                DestinationName = g.Destination!.Name,
                RoomNights = g.Rooms.Where(r => r.IsActive).Sum(r => r.Quantity) * days,
                BookedNights = g.Rooms.SelectMany(r => r.Nights).Where(n => n.Date >= from && n.Date <= to).Sum(n => n.BookedCount),
                BlockedNights = g.Rooms.SelectMany(r => r.Nights).Where(n => n.Date >= from && n.Date <= to).Sum(n => n.BlockedCount)
            })
            .ToListAsync(ct);
        houses.ForEach(h => h.OccupancyPercent = Share(h.BookedNights, h.RoomNights));

        // По направлениям — сумма уже посчитанных в БД строк по домам (их единицы, не брони).
        var destinations = houses
            .GroupBy(h => new { h.DestinationId, h.DestinationName })
            .Select(g => new DestinationOccupancyDto
            {
                DestinationId = g.Key.DestinationId,
                DestinationName = g.Key.DestinationName,
                Guesthouses = g.Count(),
                RoomNights = g.Sum(h => h.RoomNights),
                BookedNights = g.Sum(h => h.BookedNights),
                OccupancyPercent = Share(g.Sum(h => h.BookedNights), g.Sum(h => h.RoomNights))
            })
            .OrderByDescending(d => d.OccupancyPercent)
            .ToList();
        return GenericResponse<GuesthouseOccupancyReportDto>.Ok(new GuesthouseOccupancyReportDto
        {
            From = from, To = to, Guesthouses = houses, Destinations = destinations
        });
    }

    /// <summary>
    /// ФТ-8.8. Внутренний и выездной туризм по месяцам создания брони (часовой пояс агентства): выручка по правилу п. 37
    /// и число туристов (A + C + I по проданным турам, GuestsCount по гостевым домам — они всегда внутренние).
    /// Доля иностранных клиентов — PreferredLanguage = en среди клиентов с проданными бронями.
    /// </summary>
    public async Task<GenericResponse<DomesticReportDto>> GetDomesticAsync(ReportPeriod period, CancellationToken ct)
    {
        var (from, to, fromUtc, toUtc) = Resolve(period);
        if (from > to)
        {
            return GenericResponse<DomesticReportDto>.Fail("Дата «с» позже даты «по»");
        }
        var home = _home;
        var offset = (from.ToDateTime(TimeOnly.MinValue) - clock.ToUtc(from)).TotalHours;

        var tourBookings = db.Bookings.IgnoreQueryFilters()
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtc &&
                        (Sold.Contains(b.Status) || (b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0)));
        var houseBookings = db.GuesthouseBookings
            .Where(b => b.CreatedAt >= fromUtc && b.CreatedAt < toUtc &&
                        (Sold.Contains(b.Status) || (b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0)));

        var tours = await tourBookings
            .Select(b => new
            {
                Local = b.CreatedAt.AddHours(offset),
                Domestic = b.TourDeparture!.Tour!.Destination!.Country!.Name == home,
                Revenue = b.Status == BookingStatus.Cancelled ? b.PenaltyAmount : b.TotalAmount,
                Tourists = b.Status == BookingStatus.Cancelled ? 0 : b.AdultsCount + b.ChildrenCount + b.InfantsCount
            })
            .GroupBy(x => new { x.Local.Year, x.Local.Month, x.Domestic })
            .Select(g => new { g.Key.Year, g.Key.Month, g.Key.Domestic, Revenue = g.Sum(x => x.Revenue), Tourists = g.Sum(x => x.Tourists) })
            .ToListAsync(ct);
        var houses = await houseBookings
            .Select(b => new
            {
                Local = b.CreatedAt.AddHours(offset),
                Revenue = b.Status == BookingStatus.Cancelled ? b.PenaltyAmount : b.TotalAmount,
                Tourists = b.Status == BookingStatus.Cancelled ? 0 : b.GuestsCount
            })
            .GroupBy(x => new { x.Local.Year, x.Local.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Domestic = true, Revenue = g.Sum(x => x.Revenue), Tourists = g.Sum(x => x.Tourists) })
            .ToListAsync(ct);

        var months = tours.Concat(houses)
            .GroupBy(x => new { x.Year, x.Month })
            .OrderBy(g => g.Key.Year).ThenBy(g => g.Key.Month)
            .Select(g => new TourismMonthDto
            {
                Year = g.Key.Year,
                Month = g.Key.Month,
                DomesticRevenue = g.Where(x => x.Domestic).Sum(x => x.Revenue),
                DomesticTourists = g.Where(x => x.Domestic).Sum(x => x.Tourists),
                AbroadRevenue = g.Where(x => !x.Domestic).Sum(x => x.Revenue),
                AbroadTourists = g.Where(x => !x.Domestic).Sum(x => x.Tourists)
            })
            .ToList();

        var clientIds = tourBookings.Where(b => Sold.Contains(b.Status)).Select(b => b.ClientId)
            .Union(houseBookings.Where(b => Sold.Contains(b.Status)).Select(b => b.ClientId));
        var clients = await db.Clients.IgnoreQueryFilters()
            .Where(c => clientIds.Contains(c.Id))
            .GroupBy(_ => 1)
            .Select(g => new { All = g.Count(), Foreign = g.Count(c => c.PreferredLanguage == AppLanguage.English) })
            .FirstOrDefaultAsync(ct);

        return GenericResponse<DomesticReportDto>.Ok(new DomesticReportDto
        {
            From = from,
            To = to,
            Months = months,
            DomesticRevenue = months.Sum(m => m.DomesticRevenue),
            DomesticTourists = months.Sum(m => m.DomesticTourists),
            AbroadRevenue = months.Sum(m => m.AbroadRevenue),
            AbroadTourists = months.Sum(m => m.AbroadTourists),
            ClientsCount = clients?.All ?? 0,
            ForeignClientsCount = clients?.Foreign ?? 0,
            ForeignClientsShare = Share(clients?.Foreign ?? 0, clients?.All ?? 0)
        });
    }

    private static decimal Share(int part, int total) =>
        total == 0 ? 0 : Math.Round(part * 100m / total, 1, MidpointRounding.AwayFromZero);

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
                TourId = d.TourId,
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
