using System.ComponentModel.DataAnnotations;

namespace TravelAgency.Application.Features.Hotels;

public class CreateHotelDto
{
    [Required] public Guid DestinationId { get; set; }
    [Required(ErrorMessage = "Укажите название отеля"), MaxLength(150)]
    public string Name { get; set; } = string.Empty;
    /// <summary>Английская версия (ФТ-14.2).</summary>
    [MaxLength(150)] public string? NameTg { get; set; }
    [MaxLength(150)] public string? NameEn { get; set; }
    [Range(1, 5, ErrorMessage = "Звёзд должно быть от 1 до 5")]
    public int Stars { get; set; }
    [MaxLength(300)] public string? Address { get; set; }
    [MaxLength(4000)] public string? Description { get; set; }
    [MaxLength(4000)] public string? DescriptionTg { get; set; }
    [MaxLength(4000)] public string? DescriptionEn { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateHotelDto : CreateHotelDto;

public class HotelDto
{
    public Guid Id { get; set; }
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Stars { get; set; }
    public string? Address { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class HotelListItemDto
{
    public Guid Id { get; set; }
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int Stars { get; set; }
    public bool IsActive { get; set; }
}
