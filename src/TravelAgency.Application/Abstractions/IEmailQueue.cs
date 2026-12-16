namespace TravelAgency.Application.Abstractions;

/// <summary>Письмо в очереди. Тело — обычный текст.</summary>
public record EmailMessage(string To, string Subject, string Body);

/// <summary>
/// Очередь писем (ФТ-10.2): сервисы только кладут письмо, а фоновый EmailSenderService
/// отправляет его через IEmailSender вне HTTP-запроса.
/// </summary>
public interface IEmailQueue
{
    ValueTask EnqueueAsync(EmailMessage message, CancellationToken ct = default);
}

/// <summary>Отправка письма по SMTP (MailKit) — реализует Infrastructure.</summary>
public interface IEmailSender
{
    Task SendAsync(EmailMessage message, CancellationToken ct);
}
