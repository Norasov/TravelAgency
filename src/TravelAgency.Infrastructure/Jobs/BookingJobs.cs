using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions.Services;

namespace TravelAgency.Infrastructure.Jobs;

/// <summary>Каждый день в 02:00: Paid с прошедшей EndDate → Completed.</summary>
public class BookingCompletionJob(IBookingLifecycleService lifecycle, ILogger<BookingCompletionJob> logger) : JobBase(logger)
{
    protected override async Task<string> RunAsync(CancellationToken ct) =>
        $"завершено броней: {await lifecycle.CompleteFinishedAsync(ct)}";
}

/// <summary>
/// Каждый день в 02:10: выезд за 3 дня до начала (внутренний — за 1 день) → Closed, после EndDate → Completed;
/// недобор до MinParticipants за 2 дня → отмена выезда (ФТ-12.5).
/// </summary>
public class DepartureStatusJob(IBookingLifecycleService lifecycle, ILogger<DepartureStatusJob> logger) : JobBase(logger)
{
    protected override async Task<string> RunAsync(CancellationToken ct)
    {
        var r = await lifecycle.UpdateDepartureStatusesAsync(ct);
        return $"закрыто выездов: {r.Closed}, завершено: {r.Completed}, отменено из-за недобора группы: {r.CancelledUnderfilled}";
    }
}

/// <summary>Каждый день в 09:00: напоминания должникам.</summary>
public class DebtorReminderJob(IBookingLifecycleService lifecycle, ILogger<DebtorReminderJob> logger) : JobBase(logger)
{
    protected override async Task<string> RunAsync(CancellationToken ct) =>
        $"отправлено напоминаний: {await lifecycle.SendDebtorRemindersAsync(ct)}";
}

/// <summary>1-го числа в 03:00: выплаты партнёрам за прошлый месяц (12.6) — Completed-брони и штрафы, статус Pending.</summary>
public class PartnerPayoutJob(IPayoutService payouts, ILogger<PartnerPayoutJob> logger) : JobBase(logger)
{
    protected override async Task<string> RunAsync(CancellationToken ct) =>
        $"создано выплат партнёрам: {await payouts.CreateForPreviousMonthAsync(ct)}";
}
