using TravelAgency.Application.Common;
using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Features.Hotels;
using TravelAgency.Application.Features.Tours;

namespace TravelAgency.Application.Features.Destinations;

public class CreateDestinationDto
{
    [Required] public Guid CountryId { get; set; }
    [Required(ErrorMessage = "Укажите название направления"), MaxLength(100)]
    public string Name { get; set; } = string.Empty;
    /// <summary>Английская версия (ФТ-14.2).</summary>
    [MaxLength(100)] public string? NameTg { get; set; }
    [MaxLength(100)] public string? NameEn { get; set; }
    [MaxLength(4000)] public string? Description { get; set; }
    [MaxLength(4000)] public string? DescriptionTg { get; set; }
    [MaxLength(4000)] public string? DescriptionEn { get; set; }
    [MaxLength(500), PhotoUrl] public string? ImageUrl { get; set; }
    [Range(0, 9000)] public int? AltitudeMeters { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateDestinationDto : CreateDestinationDto;

/// <summary>Страница направления (ФТ-3.3): описание, фото, отели и активные туры.</summary>
public class DestinationDto
{
    public Guid Id { get; set; }
    public int? AltitudeMeters { get; set; }
    public Guid CountryId { get; set; }
    public string CountryName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; }
    public List<HotelListItemDto> Hotels { get; set; } = [];
    public List<TourListItemDto> Tours { get; set; } = [];
}

public class DestinationListItemDto
{
    public Guid Id { get; set; }
    public int? AltitudeMeters { get; set; }
    public Guid CountryId { get; set; }
    public string CountryName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; }
}
