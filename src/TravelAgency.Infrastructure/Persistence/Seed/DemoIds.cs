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

/// <summary>Постоянные Id демо-данных раздела 12.9 (Таджикистан, партнёры, туры выходного дня).</summary>
public static class DomesticDemoIds
{
    /// <summary>Партнёр-гид, демо-логин partner@travelagency.tj.</summary>
    public static readonly Guid PartnerGuide = Guid.Parse("70000000-0000-0000-0000-000000000001");
    /// <summary>Хозяин гостевого дома в статусе Pending.</summary>
    public static readonly Guid PartnerPending = Guid.Parse("70000000-0000-0000-0000-000000000006");

    /// <summary>Пример 1 из 12.6: «Искандеркуль, 1 ночь», BasePrice 450 сомони, без отеля и питания.</summary>
    public static readonly Guid TourIskanderkul = Guid.Parse("80000000-0000-0000-0000-000000000001");
    /// <summary>Выезд «Искандеркуль» через 10 дней, k_season = 1.00.</summary>
    public static readonly Guid DepartureIskanderkul10 = Guid.Parse("81000000-0000-0000-0000-000000000001");
    /// <summary>Тур партнёра на модерации (не виден в каталоге).</summary>
    public static readonly Guid TourPendingModeration = Guid.Parse("80000000-0000-0000-0000-000000000010");
}

/// <summary>Постоянные Id гостевых домов (12.9) для TravelAgency.http.</summary>
public static class GuesthouseDemoIds
{
    /// <summary>«Искандер Гест», Искандеркуль — пример 2 из 12.6.</summary>
    public static readonly Guid Iskander = Guid.Parse("90000000-0000-0000-0000-000000000008");
    /// <summary>Двухместная комната «Искандер Гест»: 250 сомони за ночь, 3 комнаты.</summary>
    public static readonly Guid IskanderDouble = Guid.Parse("91000000-0000-0000-0000-000000000081");
    /// <summary>«Чорбог», Хорог.</summary>
    public static readonly Guid Chorbog = Guid.Parse("90000000-0000-0000-0000-000000000003");
    /// <summary>«Люкс» в «Чорбог» — единственная комната: проверка «последняя комната — 201 и 409».</summary>
    public static readonly Guid ChorbogLux = Guid.Parse("91000000-0000-0000-0000-000000000032");
    /// <summary>Дом партнёра в статусе Pending — не виден в каталоге.</summary>
    public static readonly Guid PendingHouse = Guid.Parse("90000000-0000-0000-0000-000000000005");
}
