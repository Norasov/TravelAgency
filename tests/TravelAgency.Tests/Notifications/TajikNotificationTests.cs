using Microsoft.Extensions.Logging.Abstractions;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Notifications;

namespace TravelAgency.Tests.Notifications;

public class TajikNotificationTests
{
    private sealed class CaptureQueue : IEmailQueue
    {
        public List<EmailMessage> Messages { get; } = [];
        public ValueTask EnqueueAsync(EmailMessage message, CancellationToken ct = default)
        {
            Messages.Add(message);
            return ValueTask.CompletedTask;
        }
    }

    [Fact]
    public async Task All_booking_events_use_tajik_and_somoni()
    {
        var queue = new CaptureQueue();
        var service = new NotificationService(queue, NullLogger<NotificationService>.Instance);
        var info = new BookingEmailInfo("client@example.test", "Саид", "TA-2026-000001", "Помир",
            new DateOnly(2027, 1, 10), new DateOnly(2027, 1, 13), 1500, 500, 450,
            new DateTime(2027, 1, 1, 12, 0, 0, DateTimeKind.Utc), Language: "tg");

        await service.BookingCreatedAsync(info, CancellationToken.None);
        await service.BookingConfirmedAsync(info, CancellationToken.None);
        await service.BookingPaidAsync(info, null, CancellationToken.None);
        await service.BookingCancelledAsync(info, 100, 400, "бо дархости мизоҷ", CancellationToken.None);
        await service.PaymentReminderAsync(info, CancellationToken.None);

        Assert.Equal(5, queue.Messages.Count);
        Assert.All(queue.Messages, message => Assert.Contains("Брон", message.Subject, StringComparison.OrdinalIgnoreCase));
        Assert.All(queue.Messages, message => Assert.Contains("сомонӣ", message.Body));
        Assert.Contains("Пешпардохти", queue.Messages[0].Body);
        Assert.Contains("Ҷарима", queue.Messages[3].Body);
    }

    [Fact]
    public async Task Password_reset_uses_tajik_template()
    {
        var queue = new CaptureQueue();
        var service = new NotificationService(queue, NullLogger<NotificationService>.Instance);
        await service.PasswordResetAsync("client@example.test", "https://example.test/reset", CancellationToken.None, "tg");
        Assert.Single(queue.Messages);
        Assert.Contains("Барқарорсозии рамз", queue.Messages[0].Subject);
        Assert.Contains("https://example.test/reset", queue.Messages[0].Body);
    }
}
