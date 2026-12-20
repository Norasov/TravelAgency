using System.ComponentModel.DataAnnotations;

namespace TravelAgency.Application.Features.Countries;

public class CreateCountryDto
{
    [Required(ErrorMessage = "Укажите название страны"), MaxLength(100)]
    public string Name { get; set; } = string.Empty;
    [MaxLength(100)] public string? NameTg { get; set; }
    [MaxLength(100)] public string? NameEn { get; set; }
    public bool VisaRequired { get; set; }
}

public class UpdateCountryDto : CreateCountryDto;

public class CountryDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool VisaRequired { get; set; }
    public int DestinationsCount { get; set; }
}

public class CountryListItemDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool VisaRequired { get; set; }
}
