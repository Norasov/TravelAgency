namespace TravelAgency.Application.Options;

/// <summary>
/// Параметры формулы цены (5.2–5.3, 12.4, 12.6) — секция Pricing в appsettings.json.
/// Проценты указываются в процентах: 7 означает 7%.
/// </summary>
public class PricingOptions
{
    public const string SectionName = "Pricing";

    /// <summary>Доля цены ребёнка (2–11 лет) за проживание и питание.</summary>
    public decimal ChildCoefficient { get; set; } = 0.7m;

    public int EarlyBookingDays { get; set; } = 60;
    /// <summary>Раннее бронирование для внутренних туров (ФТ-12.8).</summary>
    public int DomesticEarlyBookingDays { get; set; } = 14;
    public decimal EarlyBookingPercent { get; set; } = 7m;

    public int LoyalCompletedBookings { get; set; } = 3;
    public decimal LoyalPercent { get; set; } = 5m;

    public int GroupMinPersons { get; set; } = 6;
    public decimal GroupPercent { get; set; } = 5m;

    public decimal MaxManualPercent { get; set; } = 10m;
    public decimal MaxTotalDiscountPercent { get; set; } = 15m;

    public decimal PrepaymentPercent { get; set; } = 30m;
    /// <summary>Если до выезда (заезда) меньше этого числа дней — предоплата 100%.</summary>
    public int FullPrepaymentDaysThreshold { get; set; } = 14;

    /// <summary>Комиссия агентства с партнёрских продаж по умолчанию (12.6).</summary>
    public decimal DefaultCommissionPercent { get; set; } = 10m;
}
