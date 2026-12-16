using Microsoft.Extensions.Logging;
using Quartz;

namespace TravelAgency.Infrastructure.Jobs;

/// <summary>
/// Общая часть Quartz-задач: лог «сколько обработано» (Information) или ошибка (Error) (6.3).
/// Сервисы приходят через конструктор — scope создаёт Quartz.
/// </summary>
[DisallowConcurrentExecution]
public abstract class JobBase(ILogger logger) : IJob
{
    public async ValueTask Execute(IJobExecutionContext context, CancellationToken cancellationToken)
    {
        var name = GetType().Name;
        try
        {
            var result = await RunAsync(cancellationToken);
            logger.LogInformation("{Job}: {Result}", name, result);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "{Job}: ошибка выполнения", name);
        }
    }

    protected abstract Task<string> RunAsync(CancellationToken ct);
}
