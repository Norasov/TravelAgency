namespace TravelAgency.Domain.Entities;

/// <summary>Страна (справочник).</summary>
public class Country
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool VisaRequired { get; set; }

    public ICollection<Destination> Destinations { get; set; } = new List<Destination>();
}
