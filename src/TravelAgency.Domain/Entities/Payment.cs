using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Оплата или возврат по брони. Только в базовой валюте.</summary>
public class Payment
{
    public Guid Id { get; set; }
    /// <summary>Ровно одно из BookingId и GuesthouseBookingId заполнено (CHECK).</summary>
    public Guid? BookingId { get; set; }
    public Guid? GuesthouseBookingId { get; set; }
    public PaymentType Type { get; set; }
    public PaymentMethod Method { get; set; }
    public decimal Amount { get; set; }
    public DateTime PaidAt { get; set; }
    public Guid? UserId { get; set; }
    public string? Comment { get; set; }

    public Booking? Booking { get; set; }
    public GuesthouseBooking? GuesthouseBooking { get; set; }
}
