using System.ComponentModel.DataAnnotations;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.ExtraServices;

public class CreateExtraServiceDto
{
    [Required(ErrorMessage = "Укажите название услуги"), MaxLength(150)]
    public string Name { get; set; } = string.Empty;
    [EnumDataType(typeof(ExtraServicePriceType))]
    public ExtraServicePriceType PriceType { get; set; }
    [Range(typeof(decimal), "0", "9999999999", ParseLimitsInInvariantCulture = true, ErrorMessage = "Цена не может быть отрицательной")]
    public decimal Price { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateExtraServiceDto : CreateExtraServiceDto;

public class ExtraServiceDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public ExtraServicePriceType PriceType { get; set; }
    public decimal Price { get; set; }
    public bool IsActive { get; set; }
}

public class ExtraServiceListItemDto : ExtraServiceDto;
