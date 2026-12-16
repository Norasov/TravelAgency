namespace TravelAgency.Domain.Entities;

/// <summary>Тип питания (RO, BB, HB, FB, AI). Цена — за 1 человека за ночь.</summary>
public class MealPlan
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public decimal PricePerNight { get; set; }
}
