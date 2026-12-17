using System.Globalization;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;

namespace TravelAgency.Application.Notifications;

public class NotificationService(IEmailQueue queue, ILogger<NotificationService> logger) : INotificationService
{
    private static readonly CultureInfo Ru = CultureInfo.GetCultureInfo("ru-RU");
    private const string Currency = "сомони";

    public Task BookingCreatedAsync(BookingEmailInfo i, CancellationToken ct) =>
        SendAsync(i.Email, $"Бронь {i.Number} создана",
            $"""
             Здравствуйте, {i.ClientName}!

             Бронь {i.Number} на {i.ObjectKind} «{i.TourTitle}» ({D(i.StartDate)} — {D(i.EndDate)}) создана.
             Стоимость: {M(i.Total)} {Currency}.
             Предоплата {M(i.Prepayment)} {Currency} — внесите её до {i.ExpiresAt.ToString("dd.MM.yyyy HH:mm", Ru)} (UTC), иначе бронь будет аннулирована.
             """, ct);

    public Task BookingConfirmedAsync(BookingEmailInfo i, CancellationToken ct) =>
        SendAsync(i.Email, $"Бронь {i.Number} подтверждена",
            $"""
             Здравствуйте, {i.ClientName}!

             Предоплата по брони {i.Number} получена, бронь подтверждена.
             Оплачено {M(i.Paid)} из {M(i.Total)} {Currency}. Оставшуюся сумму нужно внести не позднее чем за 14 дней до выезда.
             """, ct);

    public Task BookingPaidAsync(BookingEmailInfo i, string? extra, CancellationToken ct) =>
        SendAsync(i.Email, $"Бронь {i.Number} оплачена",
            $"""
             Здравствуйте, {i.ClientName}!

             Бронь {i.Number} на {i.ObjectKind} «{i.TourTitle}» оплачена полностью: {M(i.Total)} {Currency}. Хорошей поездки!
             {extra}
             """, ct);

    public Task BookingCancelledAsync(BookingEmailInfo i, decimal penalty, decimal refund, string reason, CancellationToken ct) =>
        SendAsync(i.Email, $"Бронь {i.Number} отменена",
            $"""
             Здравствуйте, {i.ClientName}!

             Бронь {i.Number} на {i.ObjectKind} «{i.TourTitle}» отменена. Причина: {reason}.
             Штраф: {M(penalty)} {Currency}. К возврату: {M(refund)} {Currency}.
             """, ct);

    public Task PaymentReminderAsync(BookingEmailInfo i, CancellationToken ct) =>
        SendAsync(i.Email, $"Напоминание об оплате брони {i.Number}",
            $"""
             Здравствуйте, {i.ClientName}!

             До выезда по брони {i.Number} ({D(i.StartDate)}) осталось меньше 14 дней, а оплачено {M(i.Paid)} из {M(i.Total)} {Currency}.
             Пожалуйста, внесите оставшиеся {M(i.Total - i.Paid)} {Currency}.
             """, ct);

    public Task PasswordResetAsync(string email, string resetLink, CancellationToken ct) =>
        SendAsync(email, "Сброс пароля TravelAgency",
            $"""
             Вы запросили сброс пароля. Перейдите по ссылке, чтобы задать новый пароль:
             {resetLink}

             Если вы не запрашивали сброс, просто проигнорируйте это письмо.
             """, ct);

    public async Task SendAsync(string? email, string subject, string body, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            logger.LogInformation("Письмо «{Subject}» не поставлено в очередь: у получателя нет email", subject);
            return;
        }
        await queue.EnqueueAsync(new EmailMessage(email, subject, body), ct);
        logger.LogInformation("Письмо «{Subject}» поставлено в очередь", subject);
    }

    private static string M(decimal value) => value.ToString("#,0", Ru);
    private static string D(DateOnly date) => date.ToString("dd.MM.yyyy", Ru);
}
