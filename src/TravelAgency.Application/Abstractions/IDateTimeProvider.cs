namespace TravelAgency.Application.Abstractions;

/// <summary>Текущее время. Сервисы не вызывают DateTime.UtcNow напрямую — так их можно тестировать.</summary>
public interface IDateTimeProvider
{
    /// <summary>Текущий момент в UTC.</summary>
    DateTime UtcNow { get; }

    /// <summary>Сегодняшняя дата в часовом поясе агентства (Localization:TimeZone).</summary>
    DateOnly Today { get; }

    /// <summary>Календарная дата момента <paramref name="utc"/> в часовом поясе агентства.</summary>
    DateOnly ToLocalDate(DateTime utc);
}
