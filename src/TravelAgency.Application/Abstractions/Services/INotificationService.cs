using TravelAgency.Application.Notifications;

namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Письма клиенту (ФТ-10.1). Все письма ставятся в очередь, а не отправляются внутри запроса.</summary>
public interface INotificationService
{
    Task BookingCreatedAsync(BookingEmailInfo info, CancellationToken ct);
    Task BookingConfirmedAsync(BookingEmailInfo info, CancellationToken ct);
    Task BookingPaidAsync(BookingEmailInfo info, string? extra, CancellationToken ct);
    Task BookingCancelledAsync(BookingEmailInfo info, decimal penalty, decimal refund, string reason, CancellationToken ct);
    Task PaymentReminderAsync(BookingEmailInfo info, CancellationToken ct);
    Task PasswordResetAsync(string email, string resetLink, CancellationToken ct, string language = Common.AppLanguage.Russian);
    Task SendAsync(string? email, string subject, string body, CancellationToken ct);
}
