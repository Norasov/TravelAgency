using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Infrastructure.Persistence.Seed;

/// <summary>
/// Демо-данные 12.9: Таджикистан и 8 направлений, 6 партнёров (2 гида, 1 турфирма, 3 хозяина гостевых домов,
/// один Pending), 10 туров выходного дня с 30 выездами. Цены — демонстрационные, в сомони.
/// </summary>
public class DomesticDemoSeeder(AppDbContext db, IDateTimeProvider clock, ILogger logger)
{
    public record PartnerSeed(Guid Id, string Email, string FullName, PartnerType Type, string Company, string Phone,
        string Region, PartnerStatus Status, decimal Commission);

    /// <summary>Партнёры: Email — логин (пароль Seed:DemoPassword).</summary>
    public static readonly PartnerSeed[] Partners =
    [
        new(DomesticDemoIds.PartnerGuide, "partner@travelagency.tj", "Назаров Бахтиёр", PartnerType.Guide, "Гид Бахтиёр Назаров",
            "+992901234501", "Искандеркуль", PartnerStatus.Approved, 10m),
        new(Guid.Parse("70000000-0000-0000-0000-000000000002"), "guide2@travelagency.tj", "Шарипова Мадина", PartnerType.Guide,
            "Горные тропы Фанов", "+992911234502", "Семь озёр", PartnerStatus.Approved, 12m),
        new(Guid.Parse("70000000-0000-0000-0000-000000000003"), "operator@travelagency.tj", "Каримов Алишер", PartnerType.TourOperator,
            "Pamir Jeep Tours", "+992921234503", "Хорог", PartnerStatus.Approved, 15m),
        new(Guid.Parse("70000000-0000-0000-0000-000000000004"), "gh1@travelagency.tj", "Мамадназаров Шохин", PartnerType.GuesthouseOwner,
            "Гостевые дома Памира", "+992931234504", "Хорог", PartnerStatus.Approved, 10m),
        new(Guid.Parse("70000000-0000-0000-0000-000000000005"), "gh2@travelagency.tj", "Рахимова Зарина", PartnerType.GuesthouseOwner,
            "Дом у Варзоба", "+992981234505", "Варзоб", PartnerStatus.Approved, 10m),
        new(DomesticDemoIds.PartnerPending, "gh3@travelagency.tj", "Одинаев Фирдавс", PartnerType.GuesthouseOwner,
            "Мургаб Хаус", "+992901234506", "Мургаб", PartnerStatus.Pending, 10m)
    ];

    public static readonly (string Name, string NameEn)[] Destinations =
    [
        ("Душанбе", "Dushanbe"), ("Варзоб", "Varzob"), ("Искандеркуль", "Iskanderkul"), ("Семь озёр", "Seven Lakes"),
        ("Пенджикент", "Panjakent"), ("Худжанд", "Khujand"), ("Хорог", "Khorog"), ("Мургаб", "Murghab")
    ];

    /// <summary>Создаёт страну, направления, анкеты партнёров и туры. userIds — пользователи партнёров по email.</summary>
    public async Task SeedAsync(string homeCountry, IReadOnlyDictionary<string, Guid> userIds, CancellationToken ct)
    {
        if (await db.Partners.AnyAsync(ct))
        {
            return;
        }
        var now = clock.UtcNow;
        var today = clock.Today;

        var country = await db.Countries.FirstOrDefaultAsync(c => c.Name == homeCountry, ct);
        if (country is null)
        {
            country = new Country { Id = Guid.NewGuid(), Name = homeCountry, NameEn = "Tajikistan", VisaRequired = false };
            db.Countries.Add(country);
        }

        var destinations = new Dictionary<string, Destination>();
        foreach (var (name, nameEn) in Destinations)
        {
            var destination = new Destination
            {
                Id = Guid.NewGuid(),
                CountryId = country.Id,
                Name = name,
                NameEn = nameEn,
                Description = $"{name} — одно из самых красивых мест Таджикистана.",
                DescriptionEn = $"{nameEn} is one of the most beautiful places in Tajikistan.",
                ImageUrl = $"https://images.travelagency.tj/destinations/{nameEn.ToLowerInvariant().Replace(' ', '-')}.jpg",
                IsActive = true
            };
            db.Destinations.Add(destination);
            destinations[name] = destination;
        }

        foreach (var p in Partners)
        {
            db.Partners.Add(new Partner
            {
                Id = p.Id,
                UserId = userIds[p.Email],
                Type = p.Type,
                CompanyName = p.Company,
                Phone = p.Phone,
                DestinationId = destinations[p.Region].Id,
                CommissionPercent = p.Commission,
                Status = p.Status,
                PayoutDetails = "Счёт в банке «Амонатбонк», реквизиты по запросу",
                CreatedAt = now.AddDays(-90)
            });
        }

        // 10 туров выходного дня: Id партнёра (null — тур агентства), направление, тип, ночи, цена, мин. группа.
        var guide = DomesticDemoIds.PartnerGuide;
        var guide2 = Partners[1].Id;
        var jeep = Partners[2].Id;
        var tours = new (Guid? Id, Guid? Partner, string Title, string Dest, TourType Type, int Nights, decimal Price, int Min, string Langs, string Meeting)[]
        {
            (DomesticDemoIds.TourIskanderkul, guide, "Искандеркуль, 1 ночь", "Искандеркуль", TourType.Weekend, 1, 450m, 4, "ru,en,tg",
                "Душанбе, площадь Дружбы, у фонтана, 07:00"),
            (null, guide, "Варзоб за один день", "Варзоб", TourType.Excursion, 0, 180m, 4, "ru,tg", "Душанбе, ТЦ «Пайкар», 08:00"),
            (null, guide2, "Семь озёр Маргузора", "Семь озёр", TourType.Trekking, 1, 520m, 5, "ru,en", "Пенджикент, центральная площадь, 07:30"),
            (null, guide2, "Треккинг на Алаудинские озёра", "Семь озёр", TourType.Trekking, 2, 890m, 6, "ru,en", "Душанбе, ж/д вокзал, 06:30"),
            (null, guide2, "Древний Пенджикент", "Пенджикент", TourType.Excursion, 1, 390m, 4, "ru,en,tg", "Пенджикент, музей Рудаки, 10:00"),
            (null, jeep, "Памирский тракт на джипах", "Хорог", TourType.JeepTour, 3, 2400m, 3, "ru,en", "Хорог, парк Чорбог, 08:00"),
            (null, jeep, "Мургаб и озеро Каракуль", "Мургаб", TourType.JeepTour, 3, 2800m, 3, "ru,en", "Мургаб, гостиница «Памир», 08:00"),
            (null, null, "Худжанд и Кайраккумское море", "Худжанд", TourType.Weekend, 1, 600m, 0, "ru,tg", "Душанбе, автовокзал, 06:00"),
            (null, null, "Душанбе: город за один день", "Душанбе", TourType.Excursion, 0, 150m, 0, "ru,en,tg", "Душанбе, площадь Исмоила Сомони, 10:00"),
            (DomesticDemoIds.TourPendingModeration, guide, "Ночь у Искандеркуля с баней", "Искандеркуль", TourType.Weekend, 1, 700m, 4,
                "ru,tg", "Душанбе, площадь Дружбы, 08:00")
        };

        // Английская версия (ФТ-14.2): туры выходного дня — главное, что ищут иностранцы.
        string[] titlesEn =
        [
            "Iskanderkul, 1 night", "Varzob day trip", "Seven Lakes of Marguzor", "Trek to the Alauddin Lakes", "Ancient Panjakent",
            "Pamir Highway by jeep", "Murghab and Lake Karakul", "Khujand and the Kairakkum Sea", "Dushanbe in one day",
            "Night at Iskanderkul with a bathhouse"
        ];

        var (friday, _) = TourRules.NextWeekend(today);
        var saturday = friday.AddDays(1);
        for (var i = 0; i < tours.Length; i++)
        {
            var t = tours[i];
            var tour = new Tour
            {
                Id = t.Id ?? Guid.NewGuid(),
                PartnerId = t.Partner,
                Title = t.Title,
                TitleEn = titlesEn[i],
                DestinationId = destinations[t.Dest].Id,
                HotelId = null,
                TourType = t.Type,
                Nights = t.Nights,
                BasePrice = t.Price,
                Description = $"{t.Title}: транспорт, гид, ночлег и питание по программе.",
                Included = "Транспорт из Душанбе и обратно, гид, ночлег, питание по программе.",
                DescriptionEn = $"{titlesEn[i]}: transport, guide, overnight stay and meals as per the programme.",
                IncludedEn = "Return transport from Dushanbe, guide, overnight stay, meals as per the programme.",
                ImageUrl = $"https://images.travelagency.tj/domestic/{i + 1}.jpg",
                MeetingPoint = t.Meeting,
                MinParticipants = t.Min,
                GuideLanguages = t.Langs,
                ModerationStatus = t.Id == DomesticDemoIds.TourPendingModeration ? ModerationStatus.Pending : ModerationStatus.Approved,
                IsActive = true,
                CreatedAt = now.AddDays(-60)
            };
            db.Tours.Add(tour);

            // 3 выезда на тур: ближайшие выходные (для фильтра Weekend), через 10 дней и через месяц.
            var first = i % 2 == 0 ? friday : saturday;
            var dates = i == 0
                ? new[] { (today.AddDays(10), DomesticDemoIds.DepartureIskanderkul10), (first, Guid.NewGuid()), (today.AddDays(31), Guid.NewGuid()) }
                : new[] { (first, Guid.NewGuid()), (today.AddDays(10 + i), Guid.NewGuid()), (today.AddDays(30 + i), Guid.NewGuid()) };
            foreach (var (start, id) in dates)
            {
                db.TourDepartures.Add(new TourDeparture
                {
                    Id = id,
                    TourId = tour.Id,
                    StartDate = start,
                    EndDate = start.AddDays(t.Nights),
                    TotalSeats = 12 + i % 3 * 4,
                    ReservedSeats = 0,
                    SeasonCoefficient = 1.00m,
                    Status = DepartureStatus.Open
                });
            }
        }

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Демо-данные 12.9: {Destinations} направлений, {Partners} партнёров, {Tours} туров выходного дня",
            destinations.Count, Partners.Length, tours.Length);
    }
}
