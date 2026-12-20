namespace TravelAgency.Domain.Entities;

public class Hotel
{
    public Guid Id { get; set; }
    public Guid DestinationId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameTg { get; set; }
    public int Stars { get; set; }
    public string? Address { get; set; }
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    public bool IsActive { get; set; } = true;

    public Destination? Destination { get; set; }
    public ICollection<Tour> Tours { get; set; } = new List<Tour>();
}
