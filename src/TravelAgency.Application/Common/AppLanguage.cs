using System.Globalization;

namespace TravelAgency.Application.Common;

/// <summary>
/// Язык текущего запроса (ФТ-14.1). Его выставляет UseRequestLocalization по заголовку Accept-Language
/// в CultureInfo.CurrentUICulture; неизвестный язык — русский. Application не зависит от ASP.NET Core.
/// </summary>
public static class AppLanguage
{
    public const string Russian = "ru";
    public const string English = "en";
    public const string Tajik = "tg";

    public static string Current =>
        CultureInfo.CurrentUICulture.TwoLetterISOLanguageName switch
        {
            English => English,
            Tajik => Tajik,
            _ => Russian
        };

    public static bool IsEnglish => Current == English;
    public static bool IsTajik => Current == Tajik;

    /// <summary>ru, tg или en; всё остальное — ru.</summary>
    public static string Normalize(string? language) =>
        language?.Trim().ToLowerInvariant() switch
        {
            English => English,
            Tajik => Tajik,
            _ => Russian
        };
}
