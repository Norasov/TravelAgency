using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Pricing;

/// <summary>Услуга, выбранная в расчёт: цена берётся из справочника на момент расчёта.</summary>
public record ServicePrice(Guid Id, string Name, ExtraServicePriceType PriceType, decimal Price);

/// <summary>Входные данные формулы раздела 5. Все суммы — в базовой валюте (сомони).</summary>
public record PriceInput
{
    /// <summary>BasePrice тура, уже переведённая в базовую валюту (без округления).</summary>
    public required decimal BasePrice { get; init; }
    public required int Nights { get; init; }
    public required decimal SeasonCoefficient { get; init; }
    /// <summary>k_room; 1.00, если у тура нет отеля (ФТ-12.3).</summary>
    public decimal RoomCoefficient { get; init; } = 1.00m;
    /// <summary>M — цена питания за человека за ночь; 0, если питания нет.</summary>
    public decimal MealPricePerNight { get; init; }
    public required int Adults { get; init; }
    public int Children { get; init; }
    public int Infants { get; init; }
    public IReadOnlyList<ServicePrice> Services { get; init; } = [];
    /// <summary>Календарных дней до начала выезда на дату расчёта.</summary>
    public required int DaysBeforeStart { get; init; }
    /// <summary>Число броней клиента в статусе Completed (для d_loyal).</summary>
    public int CompletedBookings { get; init; }
    public decimal ManualDiscountPercent { get; init; }
    /// <summary>Внутренний тур — раннее бронирование считается по Pricing:DomesticEarlyBookingDays.</summary>
    public bool IsDomestic { get; init; }
}

public class ServiceLine
{
    public Guid ExtraServiceId { get; set; }
    public string Name { get; set; } = string.Empty;
    public ExtraServicePriceType PriceType { get; set; }
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal Amount { get; set; }
}

public class DiscountLine
{
    /// <summary>early, loyal, group, manual.</summary>
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public decimal Percent { get; set; }
    /// <summary>false — скидка подходит, но не применена (автоматические не складываются, берётся наибольшая).</summary>
    public bool Applied { get; set; }
}

/// <summary>Результат формулы: разбивка, как в примере 5.4.</summary>
public class PriceBreakdown
{
    /// <summary>P = A + 0.7 × C.</summary>
    public decimal Persons { get; set; }
    public int Seats { get; set; }
    public decimal BaseAmount { get; set; }
    public decimal MealAmount { get; set; }
    public List<ServiceLine> Services { get; set; } = [];
    public decimal ServicesAmount { get; set; }
    public decimal Subtotal { get; set; }
    public List<DiscountLine> Discounts { get; set; } = [];
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal Total { get; set; }
    public decimal PrepaymentPercent { get; set; }
    public decimal Prepayment { get; set; }
}
