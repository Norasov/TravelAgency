using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Options;
using TravelAgency.Application.Services;
using TravelAgency.Application.Services.Bookings;
using TravelAgency.Application.Notifications;

namespace TravelAgency.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<LocalizationOptions>(configuration.GetSection(LocalizationOptions.SectionName));
        services.Configure<CurrencyOptions>(configuration.GetSection(CurrencyOptions.SectionName));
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

        services.Configure<BookingOptions>(configuration.GetSection(BookingOptions.SectionName));
        services.Configure<PenaltyOptions>(configuration.GetSection(PenaltyOptions.SectionName));
        services.AddScoped<BookingRules>();
        services.AddScoped<IBookingAccess, BookingAccess>();
        services.AddScoped<IBookingWorkflow, BookingWorkflow>();
        services.AddScoped<IBookingService, BookingService>();
        services.AddScoped<IBookingQueryService, BookingQueryService>();
        services.AddScoped<ITouristService, TouristService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<IBookingCancellationService, BookingCancellationService>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<ITourRequestService, TourRequestService>();
        services.AddScoped<ISharePreviewService, SharePreviewService>();
        services.Configure<AuthOptions>(configuration.GetSection(AuthOptions.SectionName));
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IPartnerService, PartnerService>();
        services.AddScoped<IGuesthouseService, Services.Guesthouses.GuesthouseService>();
        services.AddScoped<ICurrencyService, CurrencyService>();
        services.AddScoped<IPayoutService, PayoutService>();
        services.AddScoped<IGuesthouseBookingService, Services.Guesthouses.GuesthouseBookingService>();
        services.AddMemoryCache();
        services.Configure<CacheOptions>(configuration.GetSection(CacheOptions.SectionName));
        services.AddSingleton<IAppCache, AppCache>();
        services.Configure<JobsOptions>(configuration.GetSection(JobsOptions.SectionName));
        services.AddScoped<IBookingLifecycleService, BookingLifecycleService>();

        return services;
    }
}
