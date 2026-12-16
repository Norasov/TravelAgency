using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Options;

namespace TravelAgency.WebApi.BackgroundServices;

/// <summary>
/// Каждые Jobs:BookingExpirationIntervalMinutes минут: New с истёкшим ExpiresAt → Expired, места возвращаются (6.3).
/// Сервис — Singleton, поэтому DbContext берётся из нового scope на каждую итерацию.
/// </summary>
public class BookingExpirationService(
    IServiceScopeFactory scopeFactory,
    IOptions<JobsOptions> options,
    ILogger<BookingExpirationService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromMinutes(Math.Max(options.Value.BookingExpirationIntervalMinutes, 0.1));
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var lifecycle = scope.ServiceProvider.GetRequiredService<IBookingLifecycleService>();
                var expired = await lifecycle.ExpireOverdueAsync(stoppingToken);
                logger.LogInformation("BookingExpirationService: аннулировано броней {Count}", expired);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "BookingExpirationService: ошибка");
            }

            try
            {
                await Task.Delay(interval, stoppingToken);
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
