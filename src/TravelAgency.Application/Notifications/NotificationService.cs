using System.Globalization;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;

namespace TravelAgency.Application.Notifications;

/// <summary>
/// Письма клиенту — на языке его аккаунта: русский, таджикский или английский.
/// Суммы — только в сомони (ФТ-14.4). Письма сотрудникам и партнёрам — на русском.
/// </summary>
public class NotificationService(IEmailQueue queue, ILogger<NotificationService> logger) : INotificationService
{
    private static readonly CultureInfo Ru = CultureInfo.GetCultureInfo("ru-RU");
    private static readonly CultureInfo En = CultureInfo.GetCultureInfo("en-GB");

    public Task BookingCreatedAsync(BookingEmailInfo i, CancellationToken ct) => i.IsTajik
        ? SendAsync(i.Email, $"Брон {i.Number} эҷод шуд",
            $"Салом, {i.ClientName}!\n\nБрони {i.Number} барои {Kind(i)} «{i.TourTitle}» ({D(i)}) эҷод шуд.\nАрзиш: {M(i, i.Total)}.\nПешпардохти {M(i, i.Prepayment)} то {i.ExpiresAt.ToString("dd.MM.yyyy HH:mm", Ru)} (UTC) супоред, вагарна брон бекор мешавад.", ct)
        : i.IsEnglish
        ? SendAsync(i.Email, $"Booking {i.Number} created",
            $"""
             Dear {i.ClientName},

             Your booking {i.Number} for the {Kind(i)} "{i.TourTitle}" ({D(i)}) has been created.
             Total: {M(i, i.Total)}.
             Please pay the deposit of {M(i, i.Prepayment)} by {i.ExpiresAt.ToString("dd.MM.yyyy HH:mm", En)} (UTC), otherwise the booking will be cancelled.
             """, ct)
        : SendAsync(i.Email, $"Бронь {i.Number} создана",
            $"""
             Здравствуйте, {i.ClientName}!

             Бронь {i.Number} на {Kind(i)} «{i.TourTitle}» ({D(i)}) создана.
             Стоимость: {M(i, i.Total)}.
             Предоплата {M(i, i.Prepayment)} — внесите её до {i.ExpiresAt.ToString("dd.MM.yyyy HH:mm", Ru)} (UTC), иначе бронь будет аннулирована.
             """, ct);

    public Task BookingConfirmedAsync(BookingEmailInfo i, CancellationToken ct) => i.IsTajik
        ? SendAsync(i.Email, $"Брон {i.Number} тасдиқ шуд",
            $"Салом, {i.ClientName}!\n\nПешпардохти брони {i.Number} гирифта шуд ва брон тасдиқ гардид.\nАз {M(i, i.Total)} маблағи {M(i, i.Paid)} пардохт шуд. Маблағи боқимондаро на дертар аз 14 рӯз пеш аз оғози сафар супоред.", ct)
        : i.IsEnglish
        ? SendAsync(i.Email, $"Booking {i.Number} confirmed",
            $"""
             Dear {i.ClientName},

             We have received the deposit for booking {i.Number}; the booking is confirmed.
             Paid {M(i, i.Paid)} of {M(i, i.Total)}. The balance is due no later than 14 days before the start date.
             """, ct)
        : SendAsync(i.Email, $"Бронь {i.Number} подтверждена",
            $"""
             Здравствуйте, {i.ClientName}!

             Предоплата по брони {i.Number} получена, бронь подтверждена.
             Оплачено {M(i, i.Paid)} из {M(i, i.Total)}. Оставшуюся сумму нужно внести не позднее чем за 14 дней до начала.
             """, ct);

    public Task BookingPaidAsync(BookingEmailInfo i, string? extra, CancellationToken ct) => i.IsTajik
        ? SendAsync(i.Email, $"Брон {i.Number} пардохт шуд",
            $"Салом, {i.ClientName}!\n\nБрони {i.Number} барои {Kind(i)} «{i.TourTitle}» пурра пардохт шуд: {M(i, i.Total)}. Сафари хуш!\n{extra}", ct)
        : i.IsEnglish
        ? SendAsync(i.Email, $"Booking {i.Number} paid",
            $"""
             Dear {i.ClientName},

             Booking {i.Number} for the {Kind(i)} "{i.TourTitle}" is fully paid: {M(i, i.Total)}. Have a great trip!
             {extra}
             """, ct)
        : SendAsync(i.Email, $"Бронь {i.Number} оплачена",
            $"""
             Здравствуйте, {i.ClientName}!

             Бронь {i.Number} на {Kind(i)} «{i.TourTitle}» оплачена полностью: {M(i, i.Total)}. Хорошей поездки!
             {extra}
             """, ct);

    public Task BookingCancelledAsync(BookingEmailInfo i, decimal penalty, decimal refund, string reason, CancellationToken ct) => i.IsTajik
        ? SendAsync(i.Email, $"Брон {i.Number} бекор шуд",
            $"Салом, {i.ClientName}!\n\nБрони {i.Number} барои {Kind(i)} «{i.TourTitle}» бекор шуд. Сабаб: {reason}.\nҶарима: {M(i, penalty)}. Маблағи баргардонидашаванда: {M(i, refund)}.", ct)
        : i.IsEnglish
        ? SendAsync(i.Email, $"Booking {i.Number} cancelled",
            $"""
             Dear {i.ClientName},

             Booking {i.Number} for the {Kind(i)} "{i.TourTitle}" has been cancelled. Reason: {reason}.
             Penalty: {M(i, penalty)}. Refund: {M(i, refund)}.
             """, ct)
        : SendAsync(i.Email, $"Бронь {i.Number} отменена",
            $"""
             Здравствуйте, {i.ClientName}!

             Бронь {i.Number} на {Kind(i)} «{i.TourTitle}» отменена. Причина: {reason}.
             Штраф: {M(i, penalty)}. К возврату: {M(i, refund)}.
             """, ct);

    public Task PaymentReminderAsync(BookingEmailInfo i, CancellationToken ct) => i.IsTajik
        ? SendAsync(i.Email, $"Ёдрас оид ба пардохти брони {i.Number}",
            $"Салом, {i.ClientName}!\n\nТо оғози брони {i.Number} ({i.StartDate.ToString("dd.MM.yyyy", Ru)}) камтар аз 14 рӯз мондааст. Аз {M(i, i.Total)} маблағи {M(i, i.Paid)} пардохт шуд.\nЛутфан маблағи боқимонда — {M(i, i.Total - i.Paid)} — ро супоред.", ct)
        : i.IsEnglish
        ? SendAsync(i.Email, $"Payment reminder for booking {i.Number}",
            $"""
             Dear {i.ClientName},

             Less than 14 days remain before the start of booking {i.Number} ({i.StartDate.ToString("dd.MM.yyyy", En)}), and {M(i, i.Paid)} of {M(i, i.Total)} has been paid.
             Please pay the remaining {M(i, i.Total - i.Paid)}.
             """, ct)
        : SendAsync(i.Email, $"Напоминание об оплате брони {i.Number}",
            $"""
             Здравствуйте, {i.ClientName}!

             До начала по брони {i.Number} ({i.StartDate.ToString("dd.MM.yyyy", Ru)}) осталось меньше 14 дней, а оплачено {M(i, i.Paid)} из {M(i, i.Total)}.
             Пожалуйста, внесите оставшиеся {M(i, i.Total - i.Paid)}.
             """, ct);

    public Task PasswordResetAsync(string email, string resetLink, CancellationToken ct, string language = AppLanguage.Russian) =>
        language == AppLanguage.Tajik
            ? SendAsync(email, "Барқарорсозии рамзи TravelAgency",
                $"Шумо барқарорсозии рамзро дархост кардед. Барои гузоштани рамзи нав ба ин пайванд гузаред:\n{resetLink}\n\nАгар ин дархост аз шумо набошад, ин мактубро нодида гиред.", ct)
            : language == AppLanguage.English
            ? SendAsync(email, "TravelAgency password reset",
                $"""
                 You requested a password reset. Follow the link to set a new password:
                 {resetLink}

                 If you did not request it, just ignore this email.
                 """, ct)
            : SendAsync(email, "Сброс пароля TravelAgency",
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

    private static string Kind(BookingEmailInfo i) => (i.IsGuesthouse, i.IsEnglish, i.IsTajik) switch
    {
        (true, _, true) => "хонаи меҳмонӣ",
        (false, _, true) => "тур",
        (true, true, _) => "guesthouse",
        (true, false, _) => "гостевой дом",
        (false, true, _) => "tour",
        _ => "тур"
    };

    private static string M(BookingEmailInfo i, decimal value) => i.IsEnglish
        ? $"{value.ToString("#,0", En)} somoni (TJS)"
        : i.IsTajik ? $"{value.ToString("#,0", Ru)} сомонӣ" : $"{value.ToString("#,0", Ru)} сомони";

    private static string D(BookingEmailInfo i)
    {
        var culture = i.IsEnglish ? En : Ru;
        return $"{i.StartDate.ToString("dd.MM.yyyy", culture)} — {i.EndDate.ToString("dd.MM.yyyy", culture)}";
    }
}
