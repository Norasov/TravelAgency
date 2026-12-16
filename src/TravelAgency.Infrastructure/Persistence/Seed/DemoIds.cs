namespace TravelAgency.Infrastructure.Persistence.Seed;

/// <summary>
/// Постоянные Id демо-данных, на которые ссылается TravelAgency.http
/// (пример 5.4: тур «Анталья, 7 ночей», выезд высокого сезона, Superior, AI, трансфер, страховка).
/// </summary>
public static class DemoIds
{
    public static readonly Guid RoomStandard = Guid.Parse("10000000-0000-0000-0000-000000000001");
    public static readonly Guid RoomSuperior = Guid.Parse("10000000-0000-0000-0000-000000000002");
    public static readonly Guid RoomFamily = Guid.Parse("10000000-0000-0000-0000-000000000003");
    public static readonly Guid RoomSuite = Guid.Parse("10000000-0000-0000-0000-000000000004");

    public static readonly Guid MealRo = Guid.Parse("20000000-0000-0000-0000-000000000001");
    public static readonly Guid MealBb = Guid.Parse("20000000-0000-0000-0000-000000000002");
    public static readonly Guid MealHb = Guid.Parse("20000000-0000-0000-0000-000000000003");
    public static readonly Guid MealFb = Guid.Parse("20000000-0000-0000-0000-000000000004");
    public static readonly Guid MealAi = Guid.Parse("20000000-0000-0000-0000-000000000005");

    public static readonly Guid ServiceTransfer = Guid.Parse("30000000-0000-0000-0000-000000000001");
    public static readonly Guid ServiceInsurance = Guid.Parse("30000000-0000-0000-0000-000000000002");
    public static readonly Guid ServiceExcursion = Guid.Parse("30000000-0000-0000-0000-000000000003");
    public static readonly Guid ServiceVipLounge = Guid.Parse("30000000-0000-0000-0000-000000000004");
    public static readonly Guid ServiceVisa = Guid.Parse("30000000-0000-0000-0000-000000000005");

    /// <summary>Тур «Анталья, 7 ночей» (BasePrice 350 000).</summary>
    public static readonly Guid TourAntalya = Guid.Parse("40000000-0000-0000-0000-000000000001");
    /// <summary>Выезд тура «Анталья» через 75 дней, k_season = 1.20.</summary>
    public static readonly Guid DepartureAntalyaHigh = Guid.Parse("50000000-0000-0000-0000-000000000001");
    /// <summary>Выезд тура «Анталья» с 3 свободными местами — для проверки 409.</summary>
    public static readonly Guid DepartureAntalyaSmall = Guid.Parse("50000000-0000-0000-0000-000000000002");

    /// <summary>Клиент, привязанный к демо-пользователю client@travelagency.tj.</summary>
    public static readonly Guid ClientDemo = Guid.Parse("60000000-0000-0000-0000-000000000001");
}
