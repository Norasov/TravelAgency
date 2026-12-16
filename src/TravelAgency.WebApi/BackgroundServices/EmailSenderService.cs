using TravelAgency.Application.Abstractions;
using TravelAgency.Infrastructure.Email;

namespace TravelAgency.WebApi.BackgroundServices;

/// <summary>
/// Постоянно берёт письма из очереди Channel&lt;EmailMessage&gt; и отправляет через IEmailSender (ФТ-10.2).
/// Неудачная отправка повторяется до 3 раз; в лог пишется только тема письма, без адреса и текста.
/// </summary>
public class EmailSenderService(
    ChannelEmailQueue queue,
    IEmailSender sender,
    ILogger<EmailSenderService> logger) : BackgroundService
{
    private const int MaxAttempts = 3;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await foreach (var message in queue.Reader.ReadAllAsync(stoppingToken))
            {
                await SendWithRetryAsync(message, stoppingToken);
            }
        }
        catch (OperationCanceledException)
        {
            // Приложение останавливается.
        }
    }

    private async Task SendWithRetryAsync(EmailMessage message, CancellationToken ct)
    {
        for (var attempt = 1; attempt <= MaxAttempts; attempt++)
        {
            try
            {
                await sender.SendAsync(message, ct);
                logger.LogInformation("Письмо «{Subject}» отправлено", message.Subject);
                return;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                if (attempt == MaxAttempts)
                {
                    logger.LogError(ex, "Письмо «{Subject}» не отправлено после {Attempts} попыток", message.Subject, attempt);
                    return;
                }
                logger.LogWarning("Письмо «{Subject}»: попытка {Attempt} не удалась ({Error})", message.Subject, attempt, ex.Message);
                await Task.Delay(TimeSpan.FromSeconds(5 * attempt), ct);
            }
        }
    }
}
