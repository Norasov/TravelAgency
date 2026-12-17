using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Запись о смене статуса брони: кто, когда, из какого статуса в какой.</summary>
public class BookingStatusHistory
{
    public Guid Id { get; set; }
    /// <summary>Ровно одно из BookingId и GuesthouseBookingId заполнено (CHECK).</summary>
    public Guid? BookingId { get; set; }
    public Guid? GuesthouseBookingId { get; set; }
    public BookingStatus? FromStatus { get; set; }
    public BookingStatus ToStatus { get; set; }
    public DateTime ChangedAt { get; set; }
    public Guid? UserId { get; set; }
    public string? Comment { get; set; }

    public Booking? Booking { get; set; }
    public GuesthouseBooking? GuesthouseBooking { get; set; }
}
