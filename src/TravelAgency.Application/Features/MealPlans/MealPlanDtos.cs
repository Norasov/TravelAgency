using System.ComponentModel.DataAnnotations;

namespace TravelAgency.Application.Features.MealPlans;

public class CreateMealPlanDto
{
    [Required, RegularExpression("^(RO|BB|HB|FB|AI)$", ErrorMessage = "Код питания: RO, BB, HB, FB или AI")]
    public string Code { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите название"), MaxLength(50)]
    public string Name { get; set; } = string.Empty;
    /// <summary>Цена за 1 человека за ночь.</summary>
    [Range(typeof(decimal), "0", "9999999999", ParseLimitsInInvariantCulture = true, ErrorMessage = "Цена не может быть отрицательной")]
    public decimal PricePerNight { get; set; }
}

public class UpdateMealPlanDto : CreateMealPlanDto;

public class MealPlanDto
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public decimal PricePerNight { get; set; }
}

public class MealPlanListItemDto : MealPlanDto;
