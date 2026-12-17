namespace TravelAgency.Application.Abstractions;

/// <summary>Ключи кэша (9.3). AppCache добавляет к ним суффикс языка (ФТ-14.3).</summary>
public static class CacheKeys
{
    public const string Countries = "countries:all";
    public const string Destinations = "destinations:all";
    public const string Hotels = "hotels:all";
    public const string RoomTypes = "room-types:all";
    public const string MealPlans = "meal-plans:all";
    public const string ExtraServices = "extra-services:all";
    public const string Currencies = "currencies:all";

    public static string Tour(Guid id) => $"tour:{id}";
}

/// <summary>
/// Кэш cache-aside поверх IMemoryCache (GetOrCreateAsync). Не кэшируется то, что должно быть точным:
/// свободные места, брони, оплаты, цена.
/// </summary>
public interface IAppCache
{
    Task<T> GetOrCreateAsync<T>(string key, Func<CancellationToken, Task<T>> factory, CancellationToken ct);

    /// <summary>Описание тура: запись дополнительно сбрасывается вместе со всеми турами (<see cref="RemoveAllTours"/>).</summary>
    Task<T> GetOrCreateTourAsync<T>(Guid tourId, Func<CancellationToken, Task<T>> factory, CancellationToken ct);

    void Remove(params string[] keys);

    void RemoveTour(Guid tourId);

    /// <summary>Сбрасывает описания всех туров: изменились страна, направление или отель, которые в них показываются.</summary>
    void RemoveAllTours();
}
