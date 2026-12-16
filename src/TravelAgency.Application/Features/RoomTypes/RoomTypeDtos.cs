using System.ComponentModel.DataAnnotations;

namespace TravelAgency.Application.Features.RoomTypes;

public class CreateRoomTypeDto
{
    [Required(ErrorMessage = "Укажите название типа номера"), MaxLength(50)]
    public string Name { get; set; } = string.Empty;
    [Range(typeof(decimal), "1.00", "3.00", ParseLimitsInInvariantCulture = true, ErrorMessage = "Коэффициент должен быть от 1.00 до 3.00")]
    public decimal PriceCoefficient { get; set; } = 1.00m;
}

public class UpdateRoomTypeDto : CreateRoomTypeDto;

public class RoomTypeDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal PriceCoefficient { get; set; }
}

public class RoomTypeListItemDto : RoomTypeDto;
