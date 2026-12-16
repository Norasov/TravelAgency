using Asp.Versioning;

namespace TravelAgency.WebApi.Extensions;

public static class ApiVersioningCorsExtensions
{
    public const string FrontendPolicy = "Frontend";

    /// <summary>
    /// Версии через URL /api/v{version}: по умолчанию 1.0, заголовки api-supported-versions в ответе (ReportApiVersions).
    /// </summary>
    public static IServiceCollection AddApiVersions(this IServiceCollection services)
    {
        services
            .AddApiVersioning(options =>
            {
                options.DefaultApiVersion = new ApiVersion(1, 0);
                options.ReportApiVersions = true;
                options.ApiVersionReader = new UrlSegmentApiVersionReader();
            })
            .AddMvc()
            .AddApiExplorer(options =>
            {
                options.GroupNameFormat = "'v'VVV";
                options.SubstituteApiVersionInUrl = true;
            });
        return services;
    }

    /// <summary>
    /// Именованная политика Frontend: точный список адресов из Cors:Origins (9.1), AllowAnyOrigin не используется.
    /// </summary>
    public static IServiceCollection AddFrontendCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
        services.AddCors(options => options.AddPolicy(FrontendPolicy, policy => policy
            .WithOrigins(origins)
            .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE")
            .WithHeaders("Authorization", "Content-Type", "Accept-Language")
            .WithExposedHeaders("api-supported-versions")));
        return services;
    }
}
