using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Выезд — конкретные даты тура с ограниченным числом мест.</summary>
public class TourDeparture
{
    public Guid Id { get; set; }
    public Guid TourId { get; set; }
    public DateOnly StartDate { get; set; }
    /// <summary>StartDate + Nights, считается автоматически.</summary>
    public DateOnly EndDate { get; set; }
    public int TotalSeats { get; set; }
    public int ReservedSeats { get; set; }
    public decimal SeasonCoefficient { get; set; }
    public DepartureStatus Status { get; set; } = DepartureStatus.Open;

    public Tour? Tour { get; set; }
    public ICollection<Booking> Bookings { get; set; } = new List<Booking>();

    public int FreeSeats => TotalSeats - ReservedSeats;
}
