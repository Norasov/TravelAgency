using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Турист — человек, который едет по брони.</summary>
public class BookingTourist
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public string LastName { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public DateOnly BirthDate { get; set; }
    public string? PassportNumber { get; set; }
    public DateOnly? PassportExpiry { get; set; }
    /// <summary>Считается по возрасту на дату начала выезда.</summary>
    public TouristCategory Category { get; set; }

    public Booking? Booking { get; set; }
}
