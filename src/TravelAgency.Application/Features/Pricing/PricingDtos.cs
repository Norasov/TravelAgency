using System.ComponentModel.DataAnnotations;

namespace TravelAgency.Application.Features.Pricing;

/// <summary>
/// Запрос калькулятора (7.3). Цен в DTO нет — их считает только сервер (ФТ-6.4).
/// </summary>
public class CalculatePriceDto
{
    [Required] public Guid DepartureId { get; set; }
    /// <summary>Тип номера; пусто, если у тура нет отеля (ФТ-12.3).</summary>
    public Guid? RoomTypeId { get; set; }
    /// <summary>Питание; пусто — без питания (Meal = 0).</summary>
    public Guid? MealPlanId { get; set; }
    [Range(1, 50, ErrorMessage = "Взрослых — от 1 до 50")] public int Adults { get; set; } = 1;
    [Range(0, 50, ErrorMessage = "Детей — от 0 до 50")] public int Children { get; set; }
    [Range(0, 20, ErrorMessage = "Младенцев — от 0 до 20")] public int Infants { get; set; }
    public List<Guid> ExtraServiceIds { get; set; } = [];
    /// <summary>Клиент — для скидки постоянного клиента. Для роли Client берётся из токена.</summary>
    public Guid? ClientId { get; set; }
    /// <summary>Ручная скидка 0–10% — только менеджер (ФТ-6.3).</summary>
    [Range(typeof(decimal), "0", "100", ParseLimitsInInvariantCulture = true)] public decimal ManualDiscountPercent { get; set; }
}

/// <summary>Ответ калькулятора: разбивка, как в примере 5.4.</summary>
public class PriceCalculationDto
{
    public Guid DepartureId { get; set; }
    public string TourTitle { get; set; } = string.Empty;
    /// <summary>BasePrice тура в его валюте и курс к сомони, по которым идёт расчёт (ФТ-14.6).</summary>
    public decimal BasePriceOriginal { get; set; }
    public string BasePriceCurrency { get; set; } = "TJS";
    public decimal ExchangeRate { get; set; }
    /// <summary>Ориентировочный итог в USD, RUB, EUR (ФТ-14.5).</summary>
    public List<Features.Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public int Nights { get; set; }
    public int DaysBeforeStart { get; set; }
    public string Currency { get; set; } = "TJS";
    public decimal Persons { get; set; }
    public int Seats { get; set; }
    public decimal BaseAmount { get; set; }
    public decimal MealAmount { get; set; }
    public decimal ServicesAmount { get; set; }
    public List<ServiceLine> Services { get; set; } = [];
    public decimal Subtotal { get; set; }
    public List<DiscountLine> Discounts { get; set; } = [];
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal Total { get; set; }
    public decimal PrepaymentPercent { get; set; }
    public decimal Prepayment { get; set; }
}
