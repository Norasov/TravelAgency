namespace TravelAgency.Domain.Entities;

/// <summary>
/// Доп. услуга в брони (таблица BookingServices) — join-сущность Booking ↔ ExtraService
/// со своими данными. Класс назван BookingExtra, чтобы не путать с IBookingService.
/// </summary>
public class BookingExtra
{
    public Guid Id { get; set; }
    public Guid BookingId { get; set; }
    public Guid ExtraServiceId { get; set; }
    /// <summary>Цена копируется из справочника в момент брони.</summary>
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal Amount { get; set; }

    public Booking? Booking { get; set; }
    public ExtraService? ExtraService { get; set; }
}
