using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Infrastructure.Persistence.Seed;

/// <summary>
/// Демо-данные раздела 9.4: 5 стран, 10 направлений, 15 отелей, 20 туров, 60 выездов, 30 клиентов.
/// Цены зарубежных туров — демонстрационные, в тех же единицах, что пример 5.4,
/// чтобы проверка калькулятора (1 510 227) шла прямо на демо-данных.
/// </summary>
public class DemoDataSeeder(AppDbContext db, IDateTimeProvider clock, ILogger logger)
{
    private readonly Random _random = new(42);

    public async Task SeedAsync(Guid managerUserId, Guid clientUserId, DemoBookingSeeder? bookings, CancellationToken ct)
    {
        if (await db.Countries.AnyAsync(ct))
        {
            return;
        }

        var today = clock.Today;
        var now = clock.UtcNow;

        db.RoomTypes.AddRange(
            new RoomType { Id = DemoIds.RoomStandard, Name = "Standard", PriceCoefficient = 1.00m },
            new RoomType { Id = DemoIds.RoomSuperior, Name = "Superior", PriceCoefficient = 1.15m },
            new RoomType { Id = DemoIds.RoomFamily, Name = "Family", PriceCoefficient = 1.30m },
            new RoomType { Id = DemoIds.RoomSuite, Name = "Suite", PriceCoefficient = 1.60m });

        db.MealPlans.AddRange(
            new MealPlan { Id = DemoIds.MealRo, Code = "RO", Name = "Без питания", PricePerNight = 0m },
            new MealPlan { Id = DemoIds.MealBb, Code = "BB", Name = "Завтраки", PricePerNight = 3_000m },
            new MealPlan { Id = DemoIds.MealHb, Code = "HB", Name = "Полупансион", PricePerNight = 6_000m },
            new MealPlan { Id = DemoIds.MealFb, Code = "FB", Name = "Полный пансион", PricePerNight = 9_000m },
            new MealPlan { Id = DemoIds.MealAi, Code = "AI", Name = "Всё включено", PricePerNight = 12_000m });

        db.ExtraServices.AddRange(
            new ExtraService { Id = DemoIds.ServiceTransfer, Name = "Трансфер аэропорт — отель — аэропорт", PriceType = ExtraServicePriceType.PerPerson, Price = 15_000m },
            new ExtraService { Id = DemoIds.ServiceInsurance, Name = "Медицинская страховка", PriceType = ExtraServicePriceType.PerPersonPerDay, Price = 2_000m },
            new ExtraService { Id = DemoIds.ServiceExcursion, Name = "Обзорная экскурсия", PriceType = ExtraServicePriceType.PerPerson, Price = 25_000m },
            new ExtraService { Id = DemoIds.ServiceVipLounge, Name = "VIP-зал в аэропорту", PriceType = ExtraServicePriceType.PerBooking, Price = 40_000m },
            new ExtraService { Id = DemoIds.ServiceVisa, Name = "Визовая поддержка", PriceType = ExtraServicePriceType.PerPerson, Price = 30_000m });

        // Страны и направления.
        var countries = new (string Name, string NameEn, bool Visa, string[] Destinations)[]
        {
            ("Турция", "Turkey", false, ["Анталья", "Аланья", "Стамбул"]),
            ("ОАЭ", "UAE", true, ["Дубай", "Абу-Даби"]),
            ("Египет", "Egypt", true, ["Шарм-эль-Шейх", "Хургада"]),
            ("Таиланд", "Thailand", false, ["Пхукет", "Паттайя"]),
            ("Грузия", "Georgia", false, ["Батуми"])
        };
        // ФТ-14.2: английские названия. Для «Хургады» перевода нет — проверка, что отдаётся русский текст.
        var destinationsEn = new Dictionary<string, string>
        {
            ["Анталья"] = "Antalya", ["Аланья"] = "Alanya", ["Стамбул"] = "Istanbul", ["Дубай"] = "Dubai",
            ["Абу-Даби"] = "Abu Dhabi", ["Шарм-эль-Шейх"] = "Sharm El Sheikh", ["Пхукет"] = "Phuket",
            ["Паттайя"] = "Pattaya", ["Батуми"] = "Batumi"
        };

        var destinations = new Dictionary<string, Destination>();
        foreach (var (name, nameEn, visa, destNames) in countries)
        {
            var country = new Country { Id = Guid.NewGuid(), Name = name, NameEn = nameEn, VisaRequired = visa };
            db.Countries.Add(country);
            foreach (var destName in destNames)
            {
                var en = destinationsEn.GetValueOrDefault(destName);
                var destination = new Destination
                {
                    Id = Guid.NewGuid(),
                    CountryId = country.Id,
                    Name = destName,
                    NameEn = en,
                    Description = $"{destName} ({name}) — популярное направление у наших туристов.",
                    DescriptionEn = en is null ? null : $"{en} ({nameEn}) is a popular destination among our travellers.",
                    ImageUrl = $"https://images.travelagency.tj/destinations/{Slug(destName)}.jpg",
                    IsActive = true
                };
                db.Destinations.Add(destination);
                destinations[destName] = destination;
            }
        }

        // 15 отелей.
        var hotelData = new (string Destination, string Name, int Stars)[]
        {
            ("Анталья", "Lara Beach Resort", 5), ("Анталья", "Konyaalti Park Hotel", 4),
            ("Аланья", "Alanya Sun Palace", 4), ("Аланья", "Cleopatra Garden", 3),
            ("Стамбул", "Sultanahmet Boutique", 4),
            ("Дубай", "Marina Pearl Hotel", 5), ("Дубай", "Deira City Inn", 3),
            ("Абу-Даби", "Corniche Bay Resort", 5),
            ("Шарм-эль-Шейх", "Naama Coral Resort", 5), ("Шарм-эль-Шейх", "Sharm Sea View", 4),
            ("Хургада", "Red Sea Lagoon", 4),
            ("Пхукет", "Patong Ocean Villas", 4), ("Пхукет", "Kata Palm Resort", 5),
            ("Паттайя", "Jomtien Garden Hotel", 3),
            ("Батуми", "Black Sea Boulevard Hotel", 4)
        };
        var hotels = new List<Hotel>();
        foreach (var (destName, name, stars) in hotelData)
        {
            var hotel = new Hotel
            {
                Id = Guid.NewGuid(),
                DestinationId = destinations[destName].Id,
                Name = name,
                Stars = stars,
                Address = $"{destName}, туристическая зона",
                Description = $"Отель {stars}* в направлении {destName}.",
                DescriptionEn = destinationsEn.TryGetValue(destName, out var hotelEn) ? $"{stars}-star hotel in {hotelEn}." : null,
                IsActive = true
            };
            hotels.Add(hotel);
            db.Hotels.Add(hotel);
        }

        // 20 туров (по 2 на направление) и 60 выездов (по 3 на тур).
        var tourData = new (string Title, string Destination, int HotelIndex, TourType Type, int Nights, decimal BasePrice)[]
        {
            ("Анталья, 7 ночей", "Анталья", 0, TourType.Beach, 7, 350_000m),
            ("Анталья: море и каньоны", "Анталья", 1, TourType.Combined, 10, 420_000m),
            ("Аланья, 7 ночей", "Аланья", 2, TourType.Beach, 7, 290_000m),
            ("Аланья эконом", "Аланья", 3, TourType.Beach, 5, 190_000m),
            ("Стамбул: город двух континентов", "Стамбул", 4, TourType.Excursion, 4, 260_000m),
            ("Стамбул: выходные", "Стамбул", 4, TourType.Excursion, 3, 210_000m),
            ("Дубай Марина", "Дубай", 5, TourType.Beach, 6, 520_000m),
            ("Дубай: шопинг и пустыня", "Дубай", 6, TourType.Combined, 5, 380_000m),
            ("Абу-Даби: Лувр и Ферарри-парк", "Абу-Даби", 7, TourType.Excursion, 5, 480_000m),
            ("Абу-Даби, пляжный отдых", "Абу-Даби", 7, TourType.Beach, 7, 560_000m),
            ("Шарм-эль-Шейх, дайвинг", "Шарм-эль-Шейх", 8, TourType.Beach, 7, 330_000m),
            ("Шарм-эль-Шейх эконом", "Шарм-эль-Шейх", 9, TourType.Beach, 6, 240_000m),
            ("Хургада, 10 ночей", "Хургада", 10, TourType.Beach, 10, 300_000m),
            ("Хургада + Луксор", "Хургада", 10, TourType.Combined, 8, 360_000m),
            ("Пхукет, Патонг", "Пхукет", 11, TourType.Beach, 10, 600_000m),
            ("Пхукет: SPA и релакс", "Пхукет", 12, TourType.Health, 9, 580_000m),
            ("Паттайя, 9 ночей", "Паттайя", 13, TourType.Beach, 9, 450_000m),
            ("Паттайя + Бангкок", "Паттайя", 13, TourType.Combined, 8, 470_000m),
            ("Батуми, море и горы", "Батуми", 14, TourType.Combined, 6, 180_000m),
            ("Батуми: оздоровление", "Батуми", 14, TourType.Health, 8, 220_000m)
        };

        var titlesEn = new[]
        {
            "Antalya, 7 nights", "Antalya: sea and canyons", "Alanya, 7 nights", "Alanya budget", "Istanbul: city of two continents",
            "Istanbul weekend", "Dubai Marina", "Dubai: shopping and desert", "Abu Dhabi: Louvre and Ferrari World", "Abu Dhabi beach holiday",
            "Sharm El Sheikh diving", "Sharm El Sheikh budget", null, null, "Phuket, Patong",
            "Phuket: spa and relax", "Pattaya, 9 nights", "Pattaya + Bangkok", "Batumi: sea and mountains", "Batumi wellness"
        };
        // ФТ-14.6: туры ОАЭ — в долларах туроператора (цена в сомони ≈ прежняя по демо-курсу 10.9).
        const decimal demoUsdRate = 10.9m;

        for (var i = 0; i < tourData.Length; i++)
        {
            var (title, destName, hotelIndex, type, nights, price) = tourData[i];
            var inUsd = destName is "Дубай" or "Абу-Даби";
            var tour = new Tour
            {
                Id = i == 0 ? DemoIds.TourAntalya : Guid.NewGuid(),
                Title = title,
                TitleEn = titlesEn[i],
                DestinationId = destinations[destName].Id,
                HotelId = hotels[hotelIndex].Id,
                TourType = type,
                Nights = nights,
                BasePrice = inUsd ? Math.Round(price / demoUsdRate, 0) : price,
                BasePriceCurrency = inUsd ? "USD" : "TJS",
                Description = $"{title}: перелёт, проживание в отеле {hotels[hotelIndex].Name}.",
                DescriptionEn = titlesEn[i] is null ? null : $"{titlesEn[i]}: flights and accommodation at {hotels[hotelIndex].Name}.",
                Included = "Перелёт туда и обратно, проживание в номере Standard, сопровождение представителя.",
                IncludedEn = titlesEn[i] is null ? null : "Return flights, Standard room, local representative.",
                ImageUrl = $"https://images.travelagency.tj/tours/{i + 1}.jpg",
                IsActive = true,
                CreatedAt = now
            };
            db.Tours.Add(tour);

            if (i == 0)
            {
                // Выезды для проверки примера 5.4 и овербукинга.
                db.TourDepartures.AddRange(
                    NewDeparture(tour, today.AddDays(75), 20, 1.20m, DemoIds.DepartureAntalyaHigh),
                    NewDeparture(tour, today.AddDays(30), 3, 1.00m, DemoIds.DepartureAntalyaSmall),
                    NewDeparture(tour, today.AddDays(-30), 20, 1.00m));
                continue;
            }

            db.TourDepartures.AddRange(
                NewDeparture(tour, today.AddDays(-25 - _random.Next(0, 20)), 20, Pick(0.90m, 1.00m)),
                NewDeparture(tour, today.AddDays(10 + _random.Next(0, 40)), 20 + _random.Next(0, 3) * 5, Pick(1.00m, 1.10m)),
                NewDeparture(tour, today.AddDays(60 + _random.Next(0, 60)), 25, Pick(0.85m, 1.20m, 1.35m)));
        }

        SeedClients(clientUserId, now);
        if (bookings is not null)
        {
            await bookings.SeedAsync(managerUserId, ct);
        }

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Демо-данные загружены: 5 стран, 10 направлений, 15 отелей, 20 туров, 60 выездов, 30 клиентов, брони");
    }

    private void SeedClients(Guid clientUserId, DateTime now)
    {
        string[] lastNames =
        [
            "Рахимов", "Каримова", "Саидов", "Назарова", "Шарипов", "Юсупова", "Алиев", "Хасанова", "Мирзоев", "Иванова",
            "Сафаров", "Абдуллоева", "Петров", "Давлатова", "Холов", "Сидорова", "Бобоев", "Курбонова", "Олимов", "Смирнова",
            "Турсунов", "Ахмедова", "Козлов", "Набиева", "Гафуров", "Ёрова", "Зарипов", "Исмоилова", "Кузнецов", "Латипова"
        ];
        string[] firstNames =
        [
            "Фаррух", "Нигина", "Бахтиёр", "Мадина", "Далер", "Зарина", "Рустам", "Шахноза", "Сухроб", "Анна",
            "Фирдавс", "Гулнора", "Сергей", "Малика", "Парвиз", "Елена", "Джамшед", "Тахмина", "Комрон", "Ольга",
            "Шерзод", "Фотима", "Дмитрий", "Манижа", "Умед", "Дилноза", "Хуршед", "Мехрангез", "Алексей", "Сабрина"
        ];

        for (var i = 0; i < 30; i++)
        {
            // Телефоны в E.164: в основном Таджикистан, несколько номеров России и Узбекистана (ФТ-14.8).
            var phone = (i % 10) switch
            {
                7 => $"+7916{1_000_000 + i * 7_919:D7}",
                9 => $"+99890{1_000_000 + i * 6_133:D7}",
                _ => $"+99290{1_000_000 + i * 104_729:D7}"
            };
            db.Clients.Add(new Client
            {
                Id = i == 0 ? DemoIds.ClientDemo : Guid.NewGuid(),
                LastName = lastNames[i],
                FirstName = firstNames[i],
                BirthDate = new DateOnly(1965 + _random.Next(0, 38), 1 + _random.Next(0, 12), 1 + _random.Next(0, 28)),
                Phone = phone,
                Email = i == 0 ? DemoUsers.ClientEmail : (i % 3 == 0 ? null : $"client{i + 1}@example.com"),
                PassportNumber = $"{(i % 2 == 0 ? "A" : "B")}{4_000_000 + i * 1_337:D7}",
                PassportExpiry = new DateOnly(2030, 1 + i % 12, 15),
                Notes = i % 5 == 0 ? "Постоянный клиент, предпочитает Турцию" : null,
                // ФТ-8.8: иностранные клиенты (письма на английском) — номера России и Узбекистана.
                PreferredLanguage = i % 10 is 7 or 9 ? "en" : "ru",
                UserId = i == 0 ? clientUserId : null,
                CreatedAt = now.AddDays(-_random.Next(30, 400)),
                IsDeleted = false
            });
        }
    }

    private TourDeparture NewDeparture(Tour tour, DateOnly start, int seats, decimal season, Guid? id = null) => new()
    {
        Id = id ?? Guid.NewGuid(),
        TourId = tour.Id,
        StartDate = start,
        EndDate = start.AddDays(tour.Nights),
        TotalSeats = seats,
        ReservedSeats = 0,
        SeasonCoefficient = season,
        Status = start < clock.Today ? DepartureStatus.Completed : DepartureStatus.Open
    };

    private decimal Pick(params decimal[] values) => values[_random.Next(values.Length)];

    private static string Slug(string value) => value.ToLowerInvariant().Replace(' ', '-');
}
