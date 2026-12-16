using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Options;
using TravelAgency.Application.Services;

namespace TravelAgency.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<LocalizationOptions>(configuration.GetSection(LocalizationOptions.SectionName));
        services.Configure<PricingOptions>(configuration.GetSection(PricingOptions.SectionName));
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IDateTimeProvider, DateTimeProvider>();
        services.AddSingleton<IPhoneNumberService, PhoneNumberService>();

        // Профили AutoMapper ищутся в сборке Application.
        services.AddAutoMapper(cfg => { }, typeof(DependencyInjection).Assembly);

        services.AddScoped<ICountryService, CountryService>();
        services.AddScoped<IDestinationService, DestinationService>();
        services.AddScoped<IHotelService, HotelService>();
        services.AddScoped<IRoomTypeService, RoomTypeService>();
        services.AddScoped<IMealPlanService, MealPlanService>();
        services.AddScoped<IExtraServiceService, ExtraServiceService>();
        services.AddScoped<IClientService, ClientService>();
        services.AddScoped<ITourService, TourService>();
        services.AddScoped<IDepartureService, DepartureService>();
        services.AddScoped<IPriceCalculator, PriceCalculator>();

        return services;
    }
}
