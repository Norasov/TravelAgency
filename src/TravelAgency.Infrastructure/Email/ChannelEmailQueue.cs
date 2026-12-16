using System.Threading.Channels;
using TravelAgency.Application.Abstractions;

namespace TravelAgency.Infrastructure.Email;

/// <summary>Очередь писем в памяти на Channel&lt;EmailMessage&gt;. Singleton: один на всё приложение.</summary>
public class ChannelEmailQueue : IEmailQueue
{
    private readonly Channel<EmailMessage> _channel = Channel.CreateUnbounded<EmailMessage>(
        new UnboundedChannelOptions { SingleReader = true });

    public ChannelReader<EmailMessage> Reader => _channel.Reader;

    public ValueTask EnqueueAsync(EmailMessage message, CancellationToken ct = default) =>
        _channel.Writer.WriteAsync(message, ct);
}
