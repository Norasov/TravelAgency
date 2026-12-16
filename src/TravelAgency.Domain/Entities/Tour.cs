using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Тур — описание поездки: направление, отель, длительность, базовая цена.</summary>
public class Tour
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid DestinationId { get; set; }
    public Guid HotelId { get; set; }
    public TourType TourType { get; set; }
    public int Nights { get; set; }
    /// <summary>Цена за 1 взрослого: перелёт + номер Standard, без питания.</summary>
    public decimal BasePrice { get; set; }
    public string? Description { get; set; }
    public string? Included { get; set; }
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public Destination? Destination { get; set; }
    public Hotel? Hotel { get; set; }
    public ICollection<TourDeparture> Departures { get; set; } = new List<TourDeparture>();
}
