using System.Globalization;
using TravelAgency.Application.Common;
using TravelAgency.Application.Features.Pricing;
using TravelAgency.Application.Options;

namespace TravelAgency.Tests.Currency;

/// <summary>ФТ-14.5, ФТ-14.6: перевод цены тура в сомони по курсу и ориентировочные цены.</summary>
public class CurrencyTests
{
    private static readonly IReadOnlyList<(string, decimal)> Rates = [("USD", 10.9m), ("EUR", 11.8m)];

    [Fact]
    public void Usd_base_price_is_converted_without_rounding_then_total_is_rounded()
    {
        // 1 взрослый, 7 ночей, k_season 1.20, Standard, без питания: 321.10 USD × 10.9 = 3 499.99 TJS → × 1.20 = 4 199.988 → 4 200.
        var price = new PriceFormula(new PricingOptions()).Calculate(new PriceInput
        {
            BasePrice = 321.10m * 10.9m,
            Nights = 7,
            SeasonCoefficient = 1.20m,
            RoomCoefficient = 1.00m,
            Adults = 1,
            Services = [],
            DaysBeforeStart = 30
        });

        Assert.Equal(4_200m, price.BaseAmount);
        Assert.Equal(4_200m, price.Total);
    }

    [Fact]
    public void Approx_prices_are_rounded_to_whole_units_with_approx_sign()
    {
        var prices = new ApproxPricer(Rates, preferred: null).For(1_510_227m);

        Assert.Equal(["USD"], prices.Select(p => p.Currency));
        Assert.Equal(138_553m, prices[0].Amount);      // 1 510 227 / 10.9 = 138 552.94
        Assert.Equal("≈ 138 553 USD", prices[0].Text);
        Assert.All(prices, p => Assert.False(p.Preferred));
    }

    [Fact]
    public void Legacy_eur_preference_cannot_restore_euro()
    {
        var prices = new ApproxPricer(Rates, preferred: "EUR").For(1_000m);

        Assert.Equal("USD", Assert.Single(prices).Currency);
        Assert.False(prices[0].Preferred);
    }

    [Fact]
    public void No_price_gives_no_approx_prices() =>
        Assert.Empty(new ApproxPricer(Rates, "USD").For(null));

    [Fact]
    public void Archived_currencies_are_not_selectable_even_if_old_configuration_mentions_it()
    {
        Assert.False(CurrencyPolicy.IsSelectable("RUB"));
        Assert.False(CurrencyPolicy.IsSelectable("EUR"));
        Assert.True(CurrencyPolicy.IsSelectable("USD"));
        Assert.True(CurrencyPolicy.IsSelectable("TJS"));
        Assert.Equal(["USD"], new LocalizationOptions
        {
            DisplayCurrencies = ["USD", "RUB", "EUR", "USD"]
        }.EffectiveDisplayCurrencies);
    }

    [Theory]
    [InlineData("en", "en")]
    [InlineData("EN", "en")]
    [InlineData("ru", "ru")]
    [InlineData("tg", "tg")]
    [InlineData("TG", "tg")]
    [InlineData("de", "ru")]
    [InlineData(null, "ru")]
    public void Unknown_language_is_russian(string? input, string expected) =>
        Assert.Equal(expected, AppLanguage.Normalize(input));

    [Fact]
    public void Request_language_comes_from_ui_culture()
    {
        var previous = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("en-US");
            Assert.True(AppLanguage.IsEnglish);
            CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("ru-RU");
            Assert.Equal("ru", AppLanguage.Current);
            CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("tg");
            Assert.Equal("tg", AppLanguage.Current);
        }
        finally
        {
            CultureInfo.CurrentUICulture = previous;
        }
    }
}
