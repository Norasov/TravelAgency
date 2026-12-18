namespace TravelAgency.Domain.Entities;

/// <summary>Заявка на индивидуальный маршрут с главной страницы.</summary>
public class TourRequest
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public DateOnly? DateFrom { get; set; }
    public DateOnly? DateTo { get; set; }
    public string? Wishes { get; set; }
    public string Language { get; set; } = "ru";
    public string Status { get; set; } = "New";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
