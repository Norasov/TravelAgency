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

    public static string Current =>
        CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == English ? English : Russian;

    public static bool IsEnglish => Current == English;

    /// <summary>ru или en; всё остальное — ru.</summary>
    public static string Normalize(string? language) =>
        string.Equals(language?.Trim(), English, StringComparison.OrdinalIgnoreCase) ? English : Russian;
}
