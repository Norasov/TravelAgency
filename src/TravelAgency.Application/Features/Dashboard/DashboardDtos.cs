using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Dashboard;

public class DashboardBookingDto
{
    public Guid Id { get; set; }
    public string Kind { get; set; } = string.Empty;
    public string Number { get; set; } = string.Empty;
    public string ClientName { get; set; } = string.Empty;
    public string ObjectTitle { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public BookingStatus Status { get; set; }
    public int Persons { get; set; }
    public decimal TotalAmount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
}

public class DashboardDepartureDto
{
    public Guid Id { get; set; }
    public string TourTitle { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public int TotalSeats { get; set; }
    public int ReservedSeats { get; set; }
}

public class StaffDashboardDto
{
    public int NewTourRequests { get; set; }
    public int NewBookingsToday { get; set; }
    public int ExpiringToday { get; set; }
    public int DeparturesThisWeek { get; set; }
    public int Debtors { get; set; }
    public decimal TotalDebt { get; set; }
    public List<DashboardBookingDto> ExpiringBookings { get; set; } = [];
    public List<DashboardDepartureDto> Departures { get; set; } = [];
}

public class PartnerDashboardDto
{
    public int UpcomingTrips { get; set; }
    public int NewBookings { get; set; }
    /// <summary>Доля партнёра за завершённые и отменённые со штрафом брони текущего месяца, в сомони.</summary>
    public decimal PendingPayoutAmount { get; set; }
    public decimal? LastPayoutAmount { get; set; }
    public PayoutStatus? LastPayoutStatus { get; set; }
    public List<DashboardBookingDto> Upcoming { get; set; } = [];
    public List<DashboardBookingDto> Recent { get; set; } = [];
}
