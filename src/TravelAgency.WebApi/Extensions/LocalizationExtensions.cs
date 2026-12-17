using System.Globalization;
using Microsoft.AspNetCore.Localization;
using TravelAgency.Application.Options;

namespace TravelAgency.WebApi.Extensions;

/// <summary>
/// ФТ-14.1: язык ответа — из заголовка Accept-Language через встроенный UseRequestLocalization.
/// Поддерживаемые языки — Localization:SupportedLanguages (первый — по умолчанию); неизвестный язык — русский.
/// </summary>
public static class LocalizationExtensions
{
    public static IServiceCollection AddApiLocalization(this IServiceCollection services, IConfiguration configuration)
    {
        var options = configuration.GetSection(LocalizationOptions.SectionName).Get<LocalizationOptions>() ?? new LocalizationOptions();
        var cultures = options.EffectiveLanguages.Select(CultureInfo.GetCultureInfo).ToList();
        services.Configure<RequestLocalizationOptions>(o =>
        {
            o.DefaultRequestCulture = new RequestCulture(cultures[0]);
            o.SupportedCultures = cultures;
            o.SupportedUICultures = cultures;
            o.FallBackToParentCultures = true;
            o.FallBackToParentUICultures = true;
            // Только заголовок: язык не переключается параметром запроса или cookie.
            o.RequestCultureProviders = [new AcceptLanguageHeaderRequestCultureProvider()];
        });
        return services;
    }
}
