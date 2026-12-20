namespace TravelAgency.Domain.Entities;

/// <summary>Страна (справочник).</summary>
public class Country
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    /// <summary>Название на английском (ФТ-14.2); пусто — отдаётся русское.</summary>
    public string? NameEn { get; set; }
    public string? NameTg { get; set; }
    public bool VisaRequired { get; set; }

    public ICollection<Destination> Destinations { get; set; } = new List<Destination>();
}
