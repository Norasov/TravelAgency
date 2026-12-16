namespace TravelAgency.Application.Common;

/// <summary>Денежные округления: до целого, MidpointRounding.AwayFromZero, только decimal (5.2).</summary>
public static class Money
{
    public static decimal Round(decimal value) => decimal.Round(value, 0, MidpointRounding.AwayFromZero);

    /// <summary>Процент (например 7 → 0.07) от суммы, округлённый до целого.</summary>
    public static decimal Percent(decimal amount, decimal percent) => Round(amount * percent / 100m);
}

/// <summary>Доли агентства и партнёра (12.6): Commission = round(Amount × %), Partner = Amount − Commission.</summary>
public static class Commission
{
    /// <summary>Тур агентства: вся сумма остаётся агентству.</summary>
    public const decimal AgencyPercent = 100m;

    public static (decimal Commission, decimal Partner) Split(decimal amount, decimal percent)
    {
        var commission = Money.Percent(amount, percent);
        return (commission, amount - commission);
    }
}
