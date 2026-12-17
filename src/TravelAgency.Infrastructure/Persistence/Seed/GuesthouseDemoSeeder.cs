using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Common;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Infrastructure.Persistence.Seed;

/// <summary>
/// Демо-данные 12.9: 8 гостевых домов (5 на Памире) с 20 типами комнат и 30 бронями в разных статусах.
/// Загрузка RoomNights считается из самих броней (New, Confirmed, Paid, Completed занимают ночи).
/// </summary>
public class GuesthouseDemoSeeder(AppDbContext db, IDateTimeProvider clock, PenaltyOptions penalties, ILogger logger)
{
    private readonly Random _random = new(7);

    private record RoomSeed(Guid? Id, string Name, string NameEn, int Capacity, int Quantity, decimal Price);
    private record HouseSeed(Guid Id, Guid PartnerId, string Destination, string Name, string NameEn, bool Breakfast,
        ModerationStatus Moderation, RoomSeed[] Rooms);

    public async Task SeedAsync(CancellationToken ct)
    {
        if (await db.Guesthouses.AnyAsync(ct))
        {
            return;
        }
        var today = clock.Today;
        var now = clock.UtcNow;
        var pamir = DomesticDemoSeeder.Partners[3].Id;
        var varzob = DomesticDemoSeeder.Partners[4].Id;
        var pending = DomesticDemoIds.PartnerPending;

        HouseSeed[] houses =
        [
            new(Guid.Parse("90000000-0000-0000-0000-000000000001"), pamir, "Хорог", "Памир Лодж", "Pamir Lodge", true, ModerationStatus.Approved,
            [
                new(null, "Двухместная", "Double", 2, 4, 250m), new(null, "Семейная", "Family", 4, 2, 420m),
                new(null, "Одноместная", "Single", 1, 2, 150m), new(null, "Люкс", "Suite", 2, 1, 500m)
            ]),
            new(Guid.Parse("90000000-0000-0000-0000-000000000002"), pamir, "Хорог", "Дом у реки Гунт", "Gunt River House", true, ModerationStatus.Approved,
                [new(null, "Двухместная", "Double", 2, 3, 220m), new(null, "Трёхместная", "Triple", 3, 2, 300m)]),
            new(GuesthouseDemoIds.Chorbog, pamir, "Хорог", "Чорбог", "Chorbog", false, ModerationStatus.Approved,
            [
                new(null, "Стандарт", "Standard", 2, 5, 200m), new(GuesthouseDemoIds.ChorbogLux, "Люкс", "Suite", 2, 1, 380m),
                new(null, "Семейная", "Family", 4, 2, 400m)
            ]),
            new(Guid.Parse("90000000-0000-0000-0000-000000000004"), pamir, "Мургаб", "Каракуль Хаус", "Karakul House", true, ModerationStatus.Approved,
                [new(null, "Общая комната", "Dormitory", 6, 1, 480m), new(null, "Двухместная", "Double", 2, 3, 230m)]),
            new(GuesthouseDemoIds.PendingHouse, pending, "Мургаб", "Мургаб Хаус", "Murghab House", false, ModerationStatus.Pending,
                [new(null, "Двухместная", "Double", 2, 3, 200m), new(null, "Семейная", "Family", 4, 1, 350m)]),
            new(Guid.Parse("90000000-0000-0000-0000-000000000006"), varzob, "Варзоб", "Дом у Варзоба", "Varzob House", true, ModerationStatus.Approved,
            [
                new(null, "Двухместная", "Double", 2, 4, 300m), new(null, "Коттедж", "Cottage", 6, 1, 900m),
                new(null, "Одноместная", "Single", 1, 2, 180m)
            ]),
            new(Guid.Parse("90000000-0000-0000-0000-000000000007"), varzob, "Варзоб", "Сиёма", "Siyoma", false, ModerationStatus.Approved,
                [new(null, "Стандарт", "Standard", 2, 3, 260m), new(null, "Семейная", "Family", 4, 2, 450m)]),
            new(GuesthouseDemoIds.Iskander, varzob, "Искандеркуль", "Искандер Гест", "Iskander Guest", true, ModerationStatus.Approved,
                [new(GuesthouseDemoIds.IskanderDouble, "Двухместная", "Double", 2, 3, 250m), new(null, "Юрта", "Yurt", 4, 2, 350m)])
        ];

        var destinations = await db.Destinations.Where(d => d.Country!.Name != null)
            .ToDictionaryAsync(d => d.Name, d => d.Id, ct);
        var commission = await db.Partners.ToDictionaryAsync(p => p.Id, p => p.CommissionPercent, ct);
        var bookable = new List<(GuesthouseRoom Room, decimal Commission)>();
        var roomIndex = 0;
        foreach (var h in houses)
        {
            var house = new Guesthouse
            {
                Id = h.Id,
                PartnerId = h.PartnerId,
                DestinationId = destinations[h.Destination],
                Name = h.Name,
                NameEn = h.NameEn,
                Description = $"{h.Name} — уютный гостевой дом, домашняя кухня, помощь с трансфером.",
                DescriptionEn = $"{h.NameEn} is a cosy guesthouse with home cooking and transfer help.",
                Address = $"{h.Destination}, ул. Центральная, {10 + roomIndex}",
                Phone = null,
                ImageUrl = $"https://images.travelagency.tj/guesthouses/{h.Id.ToString()[^2..]}.jpg",
                BreakfastIncluded = h.Breakfast,
                ModerationStatus = h.Moderation,
                IsActive = true,
                CreatedAt = now.AddDays(-80)
            };
            db.Guesthouses.Add(house);
            foreach (var r in h.Rooms)
            {
                var room = new GuesthouseRoom
                {
                    Id = r.Id ?? Guid.NewGuid(), GuesthouseId = house.Id, Name = r.Name, NameEn = r.NameEn,
                    Capacity = r.Capacity, Quantity = r.Quantity, PricePerNight = r.Price, IsActive = true
                };
                db.GuesthouseRooms.Add(room);
                // В «Люкс» Чорбога брони не кладём: он нужен свободным для проверки «последняя комната».
                if (h.Moderation == ModerationStatus.Approved && room.Id != GuesthouseDemoIds.ChorbogLux)
                {
                    bookable.Add((room, commission[h.PartnerId]));
                }
                roomIndex++;
            }
        }

        var clients = await db.Clients.OrderBy(c => c.CreatedAt).Select(c => c.Id).ToListAsync(ct);
        var nights = new Dictionary<(Guid, DateOnly), int>();
        var policy = new PenaltyPolicy(penalties);
        var plan = new (BookingStatus Status, int Count)[]
        {
            (BookingStatus.Completed, 8), (BookingStatus.Paid, 6), (BookingStatus.Confirmed, 5),
            (BookingStatus.New, 4), (BookingStatus.Cancelled, 5), (BookingStatus.Expired, 2)
        };

        var created = 0;
        foreach (var (status, count) in plan)
        {
            for (var i = 0; i < count; i++)
            {
                var (room, percent) = bookable[(created * 3 + i) % bookable.Count];
                var stay = 1 + _random.Next(0, 4);
                var checkIn = status switch
                {
                    BookingStatus.Completed => today.AddDays(-45 + i * 4),
                    BookingStatus.Cancelled => today.AddDays(i < 2 ? -20 + i * 5 : 8 + i * 6),
                    BookingStatus.Expired => today.AddDays(12 + i * 3),
                    _ => today.AddDays(5 + _random.Next(0, 40))
                };
                var rooms = room.Quantity > 1 && _random.Next(0, 3) == 0 ? 2 : 1;
                var occupies = status is BookingStatus.New or BookingStatus.Confirmed or BookingStatus.Paid or BookingStatus.Completed;
                if (occupies && Enumerable.Range(0, stay).Any(n => nights.GetValueOrDefault((room.Id, checkIn.AddDays(n))) + rooms > room.Quantity))
                {
                    rooms = 1;
                    checkIn = checkIn.AddDays(stay + 1);
                }

                var createdAt = status switch
                {
                    BookingStatus.New => now.AddHours(-_random.Next(1, 12)),
                    BookingStatus.Expired => now.AddDays(-3),
                    _ => clock.ToUtc(checkIn.AddDays(-_random.Next(15, 40))).AddHours(10)
                };
                var total = Money.Round(room.PricePerNight * stay * rooms);
                var daysAtCreation = checkIn.DayNumber - DateOnly.FromDateTime(createdAt).DayNumber;
                var prepayment = Money.Percent(total, daysAtCreation < 14 ? 100m : 30m);
                var booking = new GuesthouseBooking
                {
                    Id = Guid.NewGuid(),
                    Number = $"GH-{createdAt.Year}-{await db.NextGuesthouseBookingNumberAsync(ct):D6}",
                    ClientId = clients[(created + 5) % clients.Count],
                    RoomId = room.Id,
                    CheckIn = checkIn,
                    CheckOut = checkIn.AddDays(stay),
                    Nights = stay,
                    RoomsCount = rooms,
                    GuestsCount = Math.Max(1, room.Capacity * rooms - _random.Next(0, 2)),
                    PricePerNight = room.PricePerNight,
                    TotalAmount = total,
                    PrepaymentAmount = prepayment,
                    CommissionPercent = percent,
                    Status = status,
                    CreatedAt = createdAt,
                    ExpiresAt = createdAt.AddHours(24)
                };
                (booking.CommissionAmount, booking.PartnerAmount) = Commission.Split(total, percent);

                var history = new List<(BookingStatus? From, BookingStatus To, DateTime At, string Comment)> { (null, BookingStatus.New, createdAt, "Бронь создана") };
                void Pay(decimal amount, DateTime at)
                {
                    booking.PaidAmount += amount;
                    db.Payments.Add(new Payment
                    {
                        Id = Guid.NewGuid(), GuesthouseBookingId = booking.Id, Type = PaymentType.Payment,
                        Method = _random.Next(0, 2) == 0 ? PaymentMethod.Cash : PaymentMethod.Card, Amount = amount, PaidAt = at
                    });
                }

                switch (status)
                {
                    case BookingStatus.Completed or BookingStatus.Paid:
                        Pay(total, createdAt.AddHours(3));
                        booking.ConfirmedAt = createdAt.AddHours(3);
                        history.Add((BookingStatus.New, BookingStatus.Paid, createdAt.AddHours(3), "Оплачено 100%"));
                        if (status == BookingStatus.Completed)
                        {
                            history.Add((BookingStatus.Paid, BookingStatus.Completed, clock.ToUtc(booking.CheckOut.AddDays(1)), "Проживание завершено"));
                        }
                        break;
                    case BookingStatus.Confirmed:
                        Pay(Money.Percent(total, 30m), createdAt.AddHours(2));
                        booking.ConfirmedAt = createdAt.AddHours(2);
                        history.Add((BookingStatus.New, BookingStatus.Confirmed, createdAt.AddHours(2), "Внесена предоплата"));
                        break;
                    case BookingStatus.Cancelled:
                        Pay(Money.Percent(total, 30m), createdAt.AddHours(2));
                        booking.ConfirmedAt = createdAt.AddHours(2);
                        history.Add((BookingStatus.New, BookingStatus.Confirmed, createdAt.AddHours(2), "Внесена предоплата"));
                        var daysBefore = i % 2 == 0 ? 4 : 10;
                        var cancelledAt = clock.ToUtc(checkIn.AddDays(-daysBefore)).AddHours(11);
                        if (cancelledAt > now)
                        {
                            cancelledAt = now.AddHours(-1);
                            daysBefore = checkIn.DayNumber - today.DayNumber;
                        }
                        var result = policy.Calculate(PenaltyKind.Guesthouse, daysBefore, total, booking.PaidAmount, noPenalty: false);
                        booking.PenaltyAmount = result.Penalty;
                        (booking.CommissionAmount, booking.PartnerAmount) = Commission.Split(result.Penalty, percent);
                        booking.CancelledAt = cancelledAt;
                        booking.CancelReason = "Изменились планы";
                        if (result.Refund > 0)
                        {
                            db.Payments.Add(new Payment
                            {
                                Id = Guid.NewGuid(), GuesthouseBookingId = booking.Id, Type = PaymentType.Refund, Method = PaymentMethod.Cash,
                                Amount = result.Refund, PaidAt = cancelledAt, Comment = "Возврат при отмене брони"
                            });
                        }
                        history.Add((BookingStatus.Confirmed, BookingStatus.Cancelled, cancelledAt,
                            $"Отмена клиентом: штраф {result.Percent}% = {result.Penalty}, возврат {result.Refund}"));
                        break;
                    case BookingStatus.Expired:
                        booking.CancelledAt = createdAt.AddHours(24);
                        booking.CommissionAmount = 0;
                        booking.PartnerAmount = 0;
                        history.Add((BookingStatus.New, BookingStatus.Expired, createdAt.AddHours(24), "Предоплата не внесена за 24 часа"));
                        break;
                }

                db.GuesthouseBookings.Add(booking);
                foreach (var h in history)
                {
                    db.BookingStatusHistory.Add(new BookingStatusHistory
                    {
                        Id = Guid.NewGuid(), GuesthouseBookingId = booking.Id, FromStatus = h.From, ToStatus = h.To, ChangedAt = h.At, Comment = h.Comment
                    });
                }
                if (occupies)
                {
                    for (var n = 0; n < stay; n++)
                    {
                        var key = (room.Id, checkIn.AddDays(n));
                        nights[key] = nights.GetValueOrDefault(key) + rooms;
                    }
                }
                created++;
            }
        }

        foreach (var ((roomId, date), booked) in nights)
        {
            db.RoomNights.Add(new RoomNight { Id = Guid.NewGuid(), RoomId = roomId, Date = date, BookedCount = booked });
        }
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Демо-данные 12.9: {Houses} гостевых домов, {Rooms} типов комнат, {Bookings} броней",
            houses.Length, houses.Sum(h => h.Rooms.Length), created);
    }
}
