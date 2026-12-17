using TravelAgency.Application.Common;
using TravelAgency.Application.Features.Pricing;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Application.Options;

namespace TravelAgency.Tests.Pricing;

/// <summary>Контрольные примеры раздела 12.6: комиссия агентства и доля партнёра.</summary>
public class CommissionExamplesTests
{
    private readonly PriceFormula _formula = new(new PricingOptions());

    /// <summary>
    /// Пример 1: «Искандеркуль, 1 ночь», BasePrice 450 сомони, k_season 1.00, без отеля (k_room 1.00) и питания,
    /// 2 взрослых + ребёнок 7 лет, бронь за 10 дней, комиссия 10%.
    /// </summary>
    private static PriceInput Example1(int daysBefore = 10) => new()
    {
        BasePrice = 450m,
        Nights = 1,
        SeasonCoefficient = 1.00m,
        RoomCoefficient = 1.00m,
        MealPricePerNight = 0m,
        Adults = 2,
        Children = 1,
        Services = [],
        DaysBeforeStart = daysBefore,
        IsDomestic = true
    };

    [Fact]
    public void Example_1_weekend_tour_gives_1215_commission_122_partner_1093()
    {
        var price = _formula.Calculate(Example1());

        Assert.Equal(2.7m, price.Persons);
        Assert.Equal(1_215m, price.BaseAmount);
        Assert.Equal(0m, price.MealAmount);
        Assert.Equal(0m, price.DiscountAmount);
        Assert.Equal(1_215m, price.Total);
        // До выезда меньше 14 дней — предоплата 100%.
        Assert.Equal(100m, price.PrepaymentPercent);
        Assert.Equal(1_215m, price.Prepayment);

        var (commission, partner) = Commission.Split(price.Total, 10m);
        Assert.Equal(122m, commission); // 121.5 → 122, AwayFromZero
        Assert.Equal(1_093m, partner);
    }

    [Fact]
    public void Domestic_early_booking_starts_at_14_days_not_60()
    {
        Assert.Equal(0m, _formula.Calculate(Example1(13)).DiscountAmount);
        var early = _formula.Calculate(Example1(14));
        Assert.Equal(7m, early.DiscountPercent);
        Assert.Equal(Money.Round(1_215m * 0.93m), early.Total);
    }

    [Fact]
    public void Example_2_guesthouse_gives_750_prepayment_225_commission_75_partner_675()
    {
        var total = 250m * 3 * 1;
        var (commission, partner) = Commission.Split(total, 10m);

        Assert.Equal(750m, total);
        Assert.Equal(225m, Money.Percent(total, new PricingOptions().PrepaymentPercent));
        Assert.Equal(75m, commission);
        Assert.Equal(675m, partner);
    }

    [Fact]
    public void Agency_tour_keeps_everything()
    {
        Assert.Equal((1_510_227m, 0m), Commission.Split(1_510_227m, Commission.AgencyPercent));
    }

    [Fact]
    public void Commission_on_penalty_uses_same_formula()
    {
        // Штраф 50% от 1 215 = 608 (607.5 → 608), комиссия 10% = 61 (60.8 → 61).
        var penalty = Money.Percent(1_215m, 50m);
        Assert.Equal(608m, penalty);
        Assert.Equal((61m, 547m), Commission.Split(penalty, 10m));
    }

    [Theory]
    [InlineData("2026-12-14", "2026-12-18", "2026-12-20")] // понедельник → ближайшие пт–вс
    [InlineData("2026-12-17", "2026-12-18", "2026-12-20")] // четверг
    [InlineData("2026-12-18", "2026-12-18", "2026-12-20")] // пятница — текущие выходные
    [InlineData("2026-12-19", "2026-12-19", "2026-12-20")] // суббота — с сегодняшнего дня
    [InlineData("2026-12-20", "2026-12-20", "2026-12-20")] // воскресенье
    public void Weekend_is_nearest_friday_to_sunday(string today, string from, string to)
    {
        var (f, t) = TourRules.NextWeekend(DateOnly.Parse(today));
        Assert.Equal(DateOnly.Parse(from), f);
        Assert.Equal(DateOnly.Parse(to), t);
    }
}
