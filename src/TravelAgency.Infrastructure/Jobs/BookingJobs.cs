using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions.Services;

namespace TravelAgency.Infrastructure.Jobs;

/// <summary>Каждый день в 02:00: Paid с прошедшей EndDate → Completed.</summary>
public class BookingCompletionJob(IBookingLifecycleService lifecycle, ILogger<BookingCompletionJob> logger) : JobBase(logger)
{
    protected override async Task<string> RunAsync(CancellationToken ct) =>
        $"завершено броней: {await lifecycle.CompleteFinishedAsync(ct)}";
}

/// <summary>Каждый день в 02:10: выезд за 3 дня до начала → Closed, после EndDate → Completed.</summary>
public class DepartureStatusJob(IBookingLifecycleService lifecycle, ILogger<DepartureStatusJob> logger) : JobBase(logger)
{
    protected override async Task<string> RunAsync(CancellationToken ct)
    {
        var (closed, completed) = await lifecycle.UpdateDepartureStatusesAsync(ct);
        return $"закрыто выездов: {closed}, завершено: {completed}";
    }
}

/// <summary>Каждый день в 09:00: напоминания должникам.</summary>
public class DebtorReminderJob(IBookingLifecycleService lifecycle, ILogger<DebtorReminderJob> logger) : JobBase(logger)
{
    protected override async Task<string> RunAsync(CancellationToken ct) =>
        $"отправлено напоминаний: {await lifecycle.SendDebtorRemindersAsync(ct)}";
}
