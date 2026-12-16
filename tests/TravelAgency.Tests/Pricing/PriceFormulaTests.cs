using TravelAgency.Application.Features.Pricing;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Tests.Pricing;

public class PriceFormulaTests
{
    private readonly PriceFormula _formula = new(new PricingOptions());

    /// <summary>
    /// Пример 5.4: «Анталья, 7 ночей», BasePrice 350 000, k_season 1.20, Superior 1.15, AI 12 000,
    /// 2 взрослых + ребёнок 7 лет, трансфер 15 000 PerPerson, страховка 2 000 PerPersonPerDay, бронь за 75 дней.
    /// </summary>
    private static PriceInput Example54(int daysBefore = 75) => new()
    {
        BasePrice = 350_000m,
        Nights = 7,
        SeasonCoefficient = 1.20m,
        RoomCoefficient = 1.15m,
        MealPricePerNight = 12_000m,
        Adults = 2,
        Children = 1,
        Services =
        [
            new ServicePrice(Guid.NewGuid(), "Трансфер", ExtraServicePriceType.PerPerson, 15_000m),
            new ServicePrice(Guid.NewGuid(), "Страховка", ExtraServicePriceType.PerPersonPerDay, 2_000m)
        ],
        DaysBeforeStart = daysBefore
    };

    [Fact]
    public void Example_5_4_total_is_1_510_227_and_prepayment_453_068()
    {
        var result = _formula.Calculate(Example54());

        Assert.Equal(1_510_227m, result.Total);
        Assert.Equal(453_068m, result.Prepayment);
        Assert.Equal(30m, result.PrepaymentPercent);
    }

    [Fact]
    public void Example_5_4_has_the_same_breakdown_line_by_line()
    {
        var result = _formula.Calculate(Example54());

        Assert.Equal(2.7m, result.Persons);
        Assert.Equal(1_304_100m, result.BaseAmount);
        Assert.Equal(226_800m, result.MealAmount);

        var transfer = result.Services[0];
        Assert.Equal(3, transfer.Quantity);
        Assert.Equal(45_000m, transfer.Amount);

        var insurance = result.Services[1];
        Assert.Equal(3 * 8, insurance.Quantity);
        Assert.Equal(48_000m, insurance.Amount);

        Assert.Equal(93_000m, result.ServicesAmount);
        Assert.Equal(1_623_900m, result.Subtotal);

        var early = Assert.Single(result.Discounts, d => d.Applied);
        Assert.Equal("early", early.Code);
        Assert.Equal(7m, result.DiscountPercent);
        Assert.Equal(113_673m, result.DiscountAmount);
    }

    [Fact]
    public void Automatic_discounts_do_not_add_up_and_manual_is_added_on_top_capped_at_15()
    {
        var input = Example54() with
        {
            Adults = 6,
            Children = 0,
            CompletedBookings = 3,
            ManualDiscountPercent = 10m
        };

        var result = _formula.Calculate(input);

        // max(7, 5, 5) + 10 = 17 → 15.
        Assert.Equal(15m, result.DiscountPercent);
        Assert.Equal(3, result.Discounts.Count(d => d.Code is "early" or "loyal" or "group"));
        Assert.Single(result.Discounts, d => d.Applied && d.Code != "manual");
    }

    [Theory]
    [InlineData(60, 7)]
    [InlineData(59, 0)]
    public void Early_booking_starts_at_60_days(int daysBefore, decimal expectedPercent)
    {
        var result = _formula.Calculate(Example54(daysBefore));

        Assert.Equal(expectedPercent, result.DiscountPercent);
    }

    [Theory]
    [InlineData(14, 30)]
    [InlineData(13, 100)]
    public void Prepayment_is_full_when_less_than_14_days_left(int daysBefore, decimal expectedPercent)
    {
        var result = _formula.Calculate(Example54(daysBefore));

        Assert.Equal(expectedPercent, result.PrepaymentPercent);
    }

    [Fact]
    public void Infants_travel_free_and_take_no_seat()
    {
        var withInfant = _formula.Calculate(Example54() with { Infants = 1 });
        var withoutInfant = _formula.Calculate(Example54());

        Assert.Equal(withoutInfant.Total, withInfant.Total);
        Assert.Equal(3, withInfant.Seats);
    }

    [Fact]
    public void Rounding_is_away_from_zero_on_each_part()
    {
        // 100.5 × 1 × 1 × 1 = 100.5 → 101 (а не банковское 100).
        var result = _formula.Calculate(new PriceInput
        {
            BasePrice = 100.5m, Nights = 1, SeasonCoefficient = 1m, Adults = 1, DaysBeforeStart = 30
        });

        Assert.Equal(101m, result.BaseAmount);
    }
}
