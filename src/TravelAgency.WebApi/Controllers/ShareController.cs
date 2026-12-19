using System.Globalization;
using System.Text;
using System.Text.Encodings.Web;
using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.Share;

namespace TravelAgency.WebApi.Controllers;

/// <summary>HTML для предпросмотра ссылок в мессенджерах; браузер переходит на обычную карточку.</summary>
[AllowAnonymous]
[ApiController]
[ApiVersionNeutral]
[Route("share")]
public class ShareController(ISharePreviewService previews, IConfiguration configuration) : ControllerBase
{
    [HttpGet("tours/{id:guid}")]
    public async Task<IActionResult> Tour(Guid id, CancellationToken ct) =>
        Render(await previews.GetTourAsync(id, ct), $"/share/tours/{id}", $"/tours/{id}", false);

    [HttpGet("stays/{id:guid}")]
    public async Task<IActionResult> Stay(Guid id, CancellationToken ct) =>
        Render(await previews.GetStayAsync(id, ct), $"/share/stays/{id}", $"/stays/{id}", true);

    private IActionResult Render(SharePreviewDto? data, string sharePath, string pagePath, bool perNight)
    {
        if (data is null) return NotFound();
        var configuredOrigin = configuration["Share:PublicOrigin"]?.TrimEnd('/');
        var forwardedScheme = Request.Headers["X-Forwarded-Proto"].ToString().Split(',')[0].Trim();
        var scheme = forwardedScheme is "http" or "https" ? forwardedScheme : Request.Scheme;
        var origin = Uri.TryCreate(configuredOrigin, UriKind.Absolute, out var configured) &&
                     configured.Scheme is "http" or "https"
            ? configured.GetLeftPart(UriPartial.Authority)
            : $"{scheme}://{Request.Host}";
        var shareUrl = origin + sharePath;
        var pageUrl = origin + pagePath;
        var description = data.Description?.Trim() ?? string.Empty;
        if (description.Length > 200) description = description[..200].TrimEnd() + "…";
        if (data.PriceFrom is { } price)
        {
            var priceText = $"{price.ToString("#,0", CultureInfo.GetCultureInfo("ru-RU"))} сомони";
            description = (perNight ? $"От {priceText} за ночь. " : $"От {priceText}. ") + description;
        }
        var imageUrl = ImageUrl(data.ImageUrl, origin);
        Func<string, string> encode = HtmlEncoder.Default.Encode;
        var html = new StringBuilder("<!doctype html><html lang=\"ru\"><head><meta charset=\"utf-8\">")
            .Append("<title>").Append(encode(data.Title)).Append(" — TravelAgency</title>")
            .Append("<meta name=\"description\" content=\"").Append(encode(description)).Append("\">")
            .Append("<meta property=\"og:type\" content=\"website\"><meta property=\"og:site_name\" content=\"TravelAgency\">")
            .Append("<meta property=\"og:title\" content=\"").Append(encode(data.Title)).Append("\">")
            .Append("<meta property=\"og:description\" content=\"").Append(encode(description)).Append("\">")
            .Append("<meta property=\"og:url\" content=\"").Append(encode(shareUrl)).Append("\">")
            .Append("<meta name=\"twitter:card\" content=\"").Append(imageUrl is null ? "summary" : "summary_large_image").Append("\">");
        if (imageUrl is not null)
            html.Append("<meta property=\"og:image\" content=\"").Append(encode(imageUrl)).Append("\">");
        html.Append("<link rel=\"canonical\" href=\"").Append(encode(pageUrl)).Append("\">")
            .Append("<meta http-equiv=\"refresh\" content=\"0;url=").Append(encode(pageUrl)).Append("\"></head>")
            .Append("<body><a href=\"").Append(encode(pageUrl)).Append("\">Открыть на TravelAgency</a></body></html>");
        Response.Headers.CacheControl = "public, max-age=300";
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return Content(html.ToString(), "text/html; charset=utf-8");
    }

    private static string? ImageUrl(string? image, string origin)
    {
        if (string.IsNullOrWhiteSpace(image)) return null;
        if (image.StartsWith('/') && !image.StartsWith("//")) return origin + image;
        return Uri.TryCreate(image, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https" ? uri.AbsoluteUri : null;
    }
}
