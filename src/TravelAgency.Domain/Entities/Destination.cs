namespace TravelAgency.Domain.Entities;

/// <summary>Направление: страна + город или курорт.</summary>
public class Destination
{
    public Guid Id { get; set; }
    public Guid CountryId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameTg { get; set; }
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    public string? ImageUrl { get; set; }
    /// <summary>Высота населённого пункта над уровнем моря в метрах; пусто, если значение не проверено.</summary>
    public int? AltitudeMeters { get; set; }
    public bool IsActive { get; set; } = true;

    public Country? Country { get; set; }
    public ICollection<Hotel> Hotels { get; set; } = new List<Hotel>();
    public ICollection<Tour> Tours { get; set; } = new List<Tour>();
}
