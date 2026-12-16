namespace TravelAgency.Application.Options;

/// <summary>Сроки кэша (9.3): sliding 2 минуты + absolute 30 минут. Истечение срока — только страховка.</summary>
public class CacheOptions
{
    public const string SectionName = "Cache";

    public double SlidingMinutes { get; set; } = 2;
    public double AbsoluteMinutes { get; set; } = 30;
}
