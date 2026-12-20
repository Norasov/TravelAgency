using System.Globalization;
using TravelAgency.Application.Features.Currencies;

namespace TravelAgency.Application.Common;

/// <summary>
/// Переводит цену в сомони в ориентировочные цены (ФТ-14.5): Amount = round(TJS / RateToTjs), до целого.
/// Создаётся на один запрос: курсы и валюта показа уже известны.
/// </summary>
public sealed class ApproxPricer(IReadOnlyList<(string Code, decimal Rate)> currencies, string? preferred)
{
    public static readonly ApproxPricer Empty = new([], null);

    public List<ApproxPriceDto> For(decimal? amountTjs)
    {
        if (amountTjs is not { } amount)
        {
            return [];
        }
        return currencies
            .Where(c => CurrencyPolicy.IsApproximate(c.Code))
            .Select(c =>
            {
                var value = Math.Round(amount / c.Rate, 0, MidpointRounding.AwayFromZero);
                return new ApproxPriceDto
                {
                    Currency = c.Code,
                    Amount = value,
                    Text = $"≈ {value.ToString("#,0", CultureInfo.InvariantCulture).Replace(',', ' ')} {c.Code}",
                    Preferred = c.Code == preferred
                };
            })
            .OrderByDescending(p => p.Preferred)
            .ToList();
    }
}
