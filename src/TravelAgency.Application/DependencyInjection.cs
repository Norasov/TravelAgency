using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Common;
using TravelAgency.Application.Options;

namespace TravelAgency.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<LocalizationOptions>(configuration.GetSection(LocalizationOptions.SectionName));
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IDateTimeProvider, DateTimeProvider>();

        // Профили AutoMapper ищутся в сборке Application.
        services.AddAutoMapper(cfg => { }, typeof(DependencyInjection).Assembly);

        return services;
    }
}
