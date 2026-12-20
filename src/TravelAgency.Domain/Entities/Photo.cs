using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Б-2: фото галереи. Первое по SortOrder — главное и дублируется в ImageUrl владельца для карточек.</summary>
public class Photo
{
    public Guid Id { get; set; }
    public PhotoOwnerType OwnerType { get; set; }
    public Guid OwnerId { get; set; }
    public string Url { get; set; } = string.Empty;
    public int SortOrder { get; set; }
}
