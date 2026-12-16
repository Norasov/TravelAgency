using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Оплата или возврат по брони. Только в базовой валюте.</summary>
public class Payment
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public PaymentType Type { get; set; }
    public PaymentMethod Method { get; set; }
    public decimal Amount { get; set; }
    public DateTime PaidAt { get; set; }
    public Guid? UserId { get; set; }
    public string? Comment { get; set; }

    public Booking? Booking { get; set; }
}
