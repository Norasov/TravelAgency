using System.ComponentModel.DataAnnotations;
using System.Text.RegularExpressions;

namespace TravelAgency.Application.Common;

/// <summary>
/// Б-1: ссылка на фото — полный адрес http(s) или фото, загруженное через POST /uploads
/// (/uploads/&lt;32 hex&gt;-&lt;ширина&gt;.webp). Пустое значение допустимо.
/// </summary>
public sealed partial class PhotoUrlAttribute() : ValidationAttribute("Укажите ссылку на фото, начинающуюся с https://, или загрузите фото")
{
    public override bool IsValid(object? value) => value is not string s || string.IsNullOrEmpty(s) || IsPhotoUrl(s);

    public static bool IsPhotoUrl(string s) =>
        Uploaded().IsMatch(s) ||
        (Uri.TryCreate(s, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https");

    [GeneratedRegex("^/uploads/[0-9a-f]{32}-[0-9]{3,4}\\.webp$")]
    private static partial Regex Uploaded();
}
