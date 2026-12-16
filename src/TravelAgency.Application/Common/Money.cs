namespace TravelAgency.Application.Common;

/// <summary>Денежные округления: до целого, MidpointRounding.AwayFromZero, только decimal (5.2).</summary>
public static class Money
{
    public static decimal Round(decimal value) => decimal.Round(value, 0, MidpointRounding.AwayFromZero);

    /// <summary>Процент (например 7 → 0.07) от суммы, округлённый до целого.</summary>
    public static decimal Percent(decimal amount, decimal percent) => Round(amount * percent / 100m);
}
