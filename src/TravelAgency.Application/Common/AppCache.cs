using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.Primitives;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Options;

namespace TravelAgency.Application.Common;

/// <summary>Singleton: один кэш на всё приложение. Попадание и промах пишутся в лог (видно при проверке 10.2).</summary>
public sealed class AppCache(IMemoryCache cache, IOptions<CacheOptions> options, ILogger<AppCache> logger) : IAppCache
{
    private readonly CacheOptions _options = options.Value;
    private readonly Lock _toursLock = new();
    private CancellationTokenSource _toursReset = new();

    public Task<T> GetOrCreateAsync<T>(string key, Func<CancellationToken, Task<T>> factory, CancellationToken ct) =>
        GetOrCreateCoreAsync(key, factory, null, ct);

    public Task<T> GetOrCreateTourAsync<T>(Guid tourId, Func<CancellationToken, Task<T>> factory, CancellationToken ct)
    {
        CancellationToken resetToken;
        lock (_toursLock)
        {
            resetToken = _toursReset.Token;
        }
        return GetOrCreateCoreAsync(CacheKeys.Tour(tourId), factory, resetToken, ct);
    }

    public void Remove(params string[] keys)
    {
        foreach (var key in keys)
        {
            cache.Remove(key);
            logger.LogInformation("Кэш: ключ {CacheKey} сброшен", key);
        }
    }

    public void RemoveTour(Guid tourId) => Remove(CacheKeys.Tour(tourId));

    public void RemoveAllTours()
    {
        CancellationTokenSource old;
        lock (_toursLock)
        {
            old = _toursReset;
            _toursReset = new CancellationTokenSource();
        }
        old.Cancel();
        old.Dispose();
        logger.LogInformation("Кэш: описания всех туров сброшены");
    }

    private async Task<T> GetOrCreateCoreAsync<T>(string key, Func<CancellationToken, Task<T>> factory,
        CancellationToken? resetToken, CancellationToken ct)
    {
        if (cache.TryGetValue(key, out T? cached) && cached is not null)
        {
            logger.LogInformation("Кэш: {CacheKey} отдан из кэша", key);
            return cached;
        }

        var created = await cache.GetOrCreateAsync(key, async entry =>
        {
            entry.SlidingExpiration = TimeSpan.FromMinutes(_options.SlidingMinutes);
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(_options.AbsoluteMinutes);
            if (resetToken is { } token)
            {
                entry.AddExpirationToken(new CancellationChangeToken(token));
            }
            logger.LogInformation("Кэш: {CacheKey} загружен из БД", key);
            return await factory(ct);
        });
        return created!;
    }
}
