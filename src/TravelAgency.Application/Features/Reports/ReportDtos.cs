using System.ComponentModel.DataAnnotations;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Reports;

/// <summary>Период отчёта: даты включительно, по часовому поясу агентства. Пусто — последние 30 дней.</summary>
public class ReportPeriod
{
    public DateOnly? From { get; set; }
    public DateOnly? To { get; set; }
}

public class OccupancyQuery
{
    /// <summary>Сколько дней вперёд показывать (по умолчанию 30).</summary>
    [Range(1, 365)] public int Days { get; set; } = 30;
}

/// <summary>ФТ-8.1: продажи за период.</summary>
public class SalesReportDto
{
    public DateOnly From { get; set; }
    public DateOnly To { get; set; }
    public int BookingsCount { get; set; }
    public int TouristsCount { get; set; }
    /// <summary>Выручка: Total подтверждённых, оплаченных и завершённых броней + штрафы отменённых.</summary>
    public decimal Revenue { get; set; }
    public int CancellationsCount { get; set; }
    public int ExpiredCount { get; set; }
    /// <summary>Деньги, фактически полученные за период: оплаты минус возвраты (по дате платежа).</summary>
    public decimal PaymentsReceived { get; set; }
    public decimal RefundsPaid { get; set; }
    public List<StatusCountDto> ByStatus { get; set; } = [];
}

public class StatusCountDto
{
    public BookingStatus Status { get; set; }
    public int Count { get; set; }
}

public class TopItemDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public int BookingsCount { get; set; }
    public decimal Revenue { get; set; }
}

/// <summary>ФТ-8.2: топ-10 направлений и туров по числу броней и по выручке.</summary>
public class TopReportDto
{
    public DateOnly From { get; set; }
    public DateOnly To { get; set; }
    public List<TopItemDto> DestinationsByBookings { get; set; } = [];
    public List<TopItemDto> DestinationsByRevenue { get; set; } = [];
    public List<TopItemDto> ToursByBookings { get; set; } = [];
    public List<TopItemDto> ToursByRevenue { get; set; } = [];
}

/// <summary>ФТ-8.3: продажи по менеджерам (менеджер без продаж — с нулями).</summary>
public class ManagerSalesDto
{
    public Guid ManagerId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public int BookingsCount { get; set; }
    public decimal Revenue { get; set; }
}

/// <summary>ФТ-8.4: загрузка ближайших выездов.</summary>
public class OccupancyDto
{
    public Guid DepartureId { get; set; }
    public Guid TourId { get; set; }
    public string TourTitle { get; set; } = string.Empty;
    public string DestinationName { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DepartureStatus Status { get; set; }
    public int TotalSeats { get; set; }
    public int ReservedSeats { get; set; }
    public int FreeSeats { get; set; }
    public decimal LoadPercent { get; set; }
}

/// <summary>ФТ-8.5: должники — до выезда меньше 14 дней, а оплата не 100%.</summary>
public class DebtorDto
{
    public Guid BookingId { get; set; }
    public string Number { get; set; } = string.Empty;
    public BookingStatus Status { get; set; }
    public Guid ClientId { get; set; }
    public string ClientName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string TourTitle { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public int DaysLeft { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal Debt { get; set; }
}

/// <summary>ФТ-8.6. Партнёр за период: брони, выручка, комиссия агентства и доля партнёра (к выплате).</summary>
public class PartnerReportItemDto
{
    public Guid PartnerId { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public PartnerType Type { get; set; }
    public PartnerStatus Status { get; set; }
    public decimal CommissionPercent { get; set; }
    public int BookingsCount { get; set; }
    public decimal Revenue { get; set; }
    public decimal CommissionAmount { get; set; }
    public decimal PartnerAmount { get; set; }
}

/// <summary>ФТ-8.7. Загрузка гостевого дома: доля занятых комнато-ночей за период.</summary>
public class GuesthouseOccupancyDto
{
    public Guid GuesthouseId { get; set; }
    public string Name { get; set; } = string.Empty;
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    /// <summary>Комнато-ночей всего: Σ Quantity активных комнат × число дней.</summary>
    public int RoomNights { get; set; }
    public int BookedNights { get; set; }
    public int BlockedNights { get; set; }
    /// <summary>BookedNights / RoomNights × 100, до десятых.</summary>
    public decimal OccupancyPercent { get; set; }
}

public class DestinationOccupancyDto
{
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public int Guesthouses { get; set; }
    public int RoomNights { get; set; }
    public int BookedNights { get; set; }
    public decimal OccupancyPercent { get; set; }
}

public class GuesthouseOccupancyReportDto
{
    public DateOnly From { get; set; }
    public DateOnly To { get; set; }
    public List<GuesthouseOccupancyDto> Guesthouses { get; set; } = [];
    public List<DestinationOccupancyDto> Destinations { get; set; } = [];
}

/// <summary>ФТ-8.8. Внутренний и выездной туризм по месяцам.</summary>
public class TourismMonthDto
{
    public int Year { get; set; }
    public int Month { get; set; }
    public decimal DomesticRevenue { get; set; }
    public int DomesticTourists { get; set; }
    public decimal AbroadRevenue { get; set; }
    public int AbroadTourists { get; set; }
}

public class DomesticReportDto
{
    public DateOnly From { get; set; }
    public DateOnly To { get; set; }
    public List<TourismMonthDto> Months { get; set; } = [];
    public decimal DomesticRevenue { get; set; }
    public int DomesticTourists { get; set; }
    public decimal AbroadRevenue { get; set; }
    public int AbroadTourists { get; set; }
    /// <summary>Клиенты с проданными бронями за период.</summary>
    public int ClientsCount { get; set; }
    /// <summary>Из них иностранные — PreferredLanguage = en.</summary>
    public int ForeignClientsCount { get; set; }
    /// <summary>Доля иностранных клиентов, % до десятых.</summary>
    public decimal ForeignClientsShare { get; set; }
}
