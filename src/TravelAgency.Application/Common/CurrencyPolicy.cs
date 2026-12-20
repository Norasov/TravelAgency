namespace TravelAgency.Application.Common;

/// <summary>Валюты, доступные для новых цен и ориентировочного показа.</summary>
public static class CurrencyPolicy
{
    public static bool IsSelectable(string? code) => code is "TJS" or "USD";
    public static bool IsApproximate(string? code) => code is "USD";
}
