using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Common;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Pricing;
using TravelAgency.Application.Options;
using TravelAgency.Application.Services.Bookings;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Infrastructure.Persistence.Seed;

/// <summary>
/// 50 демо-броней во всех статусах (9.4): суммы считает та же PriceFormula, штрафы — та же PenaltyPolicy.
/// Есть должники (до выезда меньше 14 дней, оплата не 100%) и брони New с истекающим сроком для фоновой задачи.
/// Выезды DepartureAntalyaHigh и DepartureAntalyaSmall остаются пустыми: на них проверяются пример 5.4 и овербукинг.
/// </summary>
public class DemoBookingSeeder(
    AppDbContext db,
    IDateTimeProvider clock,
    PricingOptions pricing,
    PenaltyOptions penalties,
    BookingOptions bookingOptions,
    ILogger logger)
{
    private readonly Random _random = new(7);
    private readonly PriceFormula _formula = new(pricing);
    private readonly PenaltyPolicy _penalty = new(penalties);

    private sealed record Plan(BookingStatus Status, bool Past, int Count);

    public async Task SeedAsync(Guid managerUserId, CancellationToken ct)
    {
        var today = clock.Today;
        var now = clock.UtcNow;

        var tours = db.Tours.Local.ToDictionary(t => t.Id);
        // ФТ-14.6: цена тура в валюте туроператора переводится по курсу из Currencies, курс фиксируется в брони.
        var rates = await db.Currencies.AsNoTracking().ToDictionaryAsync(c => c.Code, c => c.RateToTjs, ct);
        var clients = db.Clients.Local.ToList();
        var roomTypes = db.RoomTypes.Local.ToList();
        var meals = db.MealPlans.Local.ToList();
        var services = db.ExtraServices.Local.ToList();
        var reserved = new HashSet<Guid> { DemoIds.DepartureAntalyaHigh, DemoIds.DepartureAntalyaSmall };
        var past = db.TourDepartures.Local.Where(d => d.StartDate < today && !reserved.Contains(d.Id)).ToList();
        var future = db.TourDepartures.Local.Where(d => d.StartDate >= today.AddDays(5) && !reserved.Contains(d.Id)).ToList();
        var soon = future.Where(d => d.StartDate < today.AddDays(bookingOptions.DebtorDaysBeforeStart)).ToList();

        Plan[] plans =
        [
            new(BookingStatus.Completed, true, 16),
            new(BookingStatus.Cancelled, true, 2),
            new(BookingStatus.New, false, 8),
            new(BookingStatus.Confirmed, false, 10),
            new(BookingStatus.Paid, false, 7),
            new(BookingStatus.Cancelled, false, 4),
            new(BookingStatus.Expired, false, 3)
        ];

        var created = 0;
        foreach (var plan in plans)
        {
            for (var i = 0; i < plan.Count; i++)
            {
                // Первые Confirmed — на ближайшие выезды: это должники для отчёта и напоминаний.
                var pool = plan.Past ? past : plan.Status == BookingStatus.Confirmed && i < 3 && soon.Count > 0 ? soon : future;
                var client = plan.Status == BookingStatus.Completed && i < 3 ? clients[0] : clients[_random.Next(1, clients.Count)];
                var adults = 1 + _random.Next(0, 3);
                var children = _random.Next(0, 3) == 0 ? 1 + _random.Next(0, 2) : 0;
                var infants = _random.Next(0, 6) == 0 ? 1 : 0;
                var seats = adults + children;

                var departure = PickDeparture(pool, seats, plan.Status);
                if (departure is null)
                {
                    continue;
                }

                var tour = tours[departure.TourId];
                var createdAt = plan.Past
                    ? clock.ToUtc(departure.StartDate.AddDays(-_random.Next(20, 80))).AddHours(_random.Next(9, 18))
                    : plan.Status switch
                    {
                        BookingStatus.New => now.AddHours(-_random.Next(1, 60)),
                        BookingStatus.Expired => now.AddDays(-_random.Next(4, 10)),
                        _ => now.AddDays(-_random.Next(3, 25))
                    };
                var createdDay = clock.ToLocalDate(createdAt);
                var daysBefore = departure.StartDate.DayNumber - createdDay.DayNumber;

                var room = roomTypes[_random.Next(roomTypes.Count)];
                var meal = _random.Next(0, 5) == 0 ? null : meals[_random.Next(meals.Count)];
                var chosen = services.OrderBy(_ => _random.Next()).Take(_random.Next(0, 3)).ToList();

                var rate = rates[tour.BasePriceCurrency];
                var price = _formula.Calculate(new PriceInput
                {
                    BasePrice = tour.BasePrice * rate,
                    Nights = tour.Nights,
                    SeasonCoefficient = departure.SeasonCoefficient,
                    RoomCoefficient = room.PriceCoefficient,
                    MealPricePerNight = meal?.PricePerNight ?? 0m,
                    Adults = adults,
                    Children = children,
                    Infants = infants,
                    Services = chosen.Select(s => new ServicePrice(s.Id, s.Name, s.PriceType, s.Price)).ToList(),
                    DaysBeforeStart = daysBefore
                });

                var sequence = await db.NextBookingNumberAsync(ct);
                var booking = new Booking
                {
                    Id = Guid.NewGuid(),
                    Number = $"TA-{createdAt.Year}-{sequence:D6}",
                    ClientId = client.Id,
                    TourDepartureId = departure.Id,
                    ManagerId = _random.Next(0, 10) < 6 ? managerUserId : null,
                    RoomTypeId = room.Id,
                    MealPlanId = meal?.Id,
                    AdultsCount = adults,
                    ChildrenCount = children,
                    InfantsCount = infants,
                    Status = BookingStatus.New,
                    BaseAmount = price.BaseAmount,
                    MealAmount = price.MealAmount,
                    ServicesAmount = price.ServicesAmount,
                    DiscountPercent = price.DiscountPercent,
                    DiscountAmount = price.DiscountAmount,
                    TotalAmount = price.Total,
                    PrepaymentAmount = price.Prepayment,
                    // Туры агентства (12.6): вся сумма — агентству.
                    CommissionPercent = Commission.AgencyPercent,
                    CommissionAmount = price.Total,
                    BasePriceOriginal = tour.BasePrice,
                    BasePriceCurrency = tour.BasePriceCurrency,
                    ExchangeRate = rate,
                    CreatedAt = createdAt,
                    ExpiresAt = createdAt.AddHours(bookingOptions.ExpirationHours),
                    Comment = i % 4 == 0 ? "Демо-бронь" : null
                };
                booking.Services = price.Services.Select(s => new BookingExtra
                {
                    Id = Guid.NewGuid(), BookingId = booking.Id, ExtraServiceId = s.ExtraServiceId,
                    UnitPrice = s.UnitPrice, Quantity = s.Quantity, Amount = s.Amount
                }).ToList();
                History(booking, null, BookingStatus.New, createdAt, booking.ManagerId, "Бронь создана");

                Advance(booking, plan.Status, departure, managerUserId);
                if (booking.Status is BookingStatus.New or BookingStatus.Confirmed or BookingStatus.Paid or BookingStatus.Completed)
                {
                    departure.ReservedSeats += seats;
                }

                db.Bookings.Add(booking);
                created++;
            }
        }

        logger.LogInformation("Демо-брони загружены: {Count}", created);
    }

    private TourDeparture? PickDeparture(List<TourDeparture> pool, int seats, BookingStatus status)
    {
        var holdsSeats = status is not (BookingStatus.Cancelled or BookingStatus.Expired);
        var candidates = pool.Where(d => !holdsSeats || d.ReservedSeats + seats <= d.TotalSeats - 2).ToList();
        return candidates.Count == 0 ? null : candidates[_random.Next(candidates.Count)];
    }

    /// <summary>Проводит бронь по графу статусов: оплаты, туристы, отмена со штрафом, история.</summary>
    private void Advance(Booking booking, BookingStatus target, TourDeparture departure, Guid managerUserId)
    {
        var start = departure.StartDate;
        var day = booking.CreatedAt;

        switch (target)
        {
            case BookingStatus.New:
                if (booking.Comment is null && _random.Next(0, 2) == 0)
                {
                    // Часть свежих броней с небольшой оплатой меньше 30%: остаются New.
                    Pay(booking, Money.Percent(booking.TotalAmount, 10), day.AddHours(2), managerUserId);
                }
                return;

            case BookingStatus.Expired:
                History(booking, BookingStatus.New, BookingStatus.Expired, booking.ExpiresAt, null, "Не оплачено за 72 часа");
                booking.Status = BookingStatus.Expired;
                booking.CancelledAt = booking.ExpiresAt;
                booking.CommissionAmount = 0;
                return;

            case BookingStatus.Confirmed:
            {
                var percent = 30 + _random.Next(0, 4) * 10;
                Pay(booking, Money.Percent(booking.TotalAmount, percent), day.AddHours(5), managerUserId);
                Confirm(booking, day.AddHours(5), managerUserId, "Внесена предоплата");
                if (_random.Next(0, 2) == 0)
                {
                    AddTourists(booking, start, departure.EndDate, withPassports: false);
                }
                return;
            }

            case BookingStatus.Paid:
            case BookingStatus.Completed:
            {
                var prepay = Money.Percent(booking.TotalAmount, 40);
                Pay(booking, prepay, day.AddHours(4), managerUserId);
                Confirm(booking, day.AddHours(4), managerUserId, "Внесена предоплата");
                AddTourists(booking, start, departure.EndDate, withPassports: true);
                var paidDay = day.AddDays(_random.Next(1, 3));
                Pay(booking, booking.TotalAmount - booking.PaidAmount, paidDay, managerUserId);
                History(booking, BookingStatus.Confirmed, BookingStatus.Paid, paidDay, managerUserId, "Оплачено 100%");
                booking.Status = BookingStatus.Paid;
                if (target == BookingStatus.Completed)
                {
                    var done = clock.ToUtc(departure.EndDate.AddDays(1));
                    History(booking, BookingStatus.Paid, BookingStatus.Completed, done, null, "Поездка завершена");
                    booking.Status = BookingStatus.Completed;
                }
                return;
            }

            case BookingStatus.Cancelled:
            {
                Pay(booking, Money.Percent(booking.TotalAmount, 30), day.AddHours(3), managerUserId);
                Confirm(booking, day.AddHours(3), managerUserId, "Внесена предоплата");
                var cancelDay = clock.ToLocalDate(day).AddDays(_random.Next(1, 6));
                var cancelAt = clock.ToUtc(cancelDay).AddHours(11);
                if (cancelAt > clock.UtcNow)
                {
                    cancelAt = clock.UtcNow.AddHours(-1);
                    cancelDay = clock.ToLocalDate(cancelAt);
                }
                var result = _penalty.Calculate(PenaltyKind.Foreign, start.DayNumber - cancelDay.DayNumber,
                    booking.TotalAmount, booking.PaidAmount, noPenalty: false);
                booking.PenaltyAmount = result.Penalty;
                booking.CommissionAmount = result.Penalty;
                booking.CancelReason = "Изменились планы клиента";
                booking.CancelledAt = cancelAt;
                booking.Status = BookingStatus.Cancelled;
                History(booking, BookingStatus.Confirmed, BookingStatus.Cancelled, cancelAt, managerUserId,
                    $"Отмена клиентом: штраф {result.Percent}% = {result.Penalty}, возврат {result.Refund}");
                if (result.Refund > 0)
                {
                    booking.Payments.Add(new Payment
                    {
                        Id = Guid.NewGuid(), BookingId = booking.Id, Type = PaymentType.Refund, Method = PaymentMethod.Card,
                        Amount = result.Refund, PaidAt = cancelAt, UserId = managerUserId, Comment = "Возврат при отмене брони"
                    });
                }
                return;
            }
        }
    }

    private void Pay(Booking booking, decimal amount, DateTime at, Guid userId)
    {
        if (amount <= 0)
        {
            return;
        }
        booking.PaidAmount += amount;
        booking.Payments.Add(new Payment
        {
            Id = Guid.NewGuid(),
            BookingId = booking.Id,
            Type = PaymentType.Payment,
            Method = (PaymentMethod)_random.Next(0, 3),
            Amount = amount,
            PaidAt = at,
            UserId = userId
        });
    }

    private static void Confirm(Booking booking, DateTime at, Guid userId, string comment)
    {
        History(booking, BookingStatus.New, BookingStatus.Confirmed, at, userId, comment);
        booking.Status = BookingStatus.Confirmed;
        booking.ConfirmedAt = at;
    }

    private static void History(Booking booking, BookingStatus? from, BookingStatus to, DateTime at, Guid? userId, string comment) =>
        booking.StatusHistory.Add(new BookingStatusHistory
        {
            Id = Guid.NewGuid(), BookingId = booking.Id, FromStatus = from, ToStatus = to, ChangedAt = at, UserId = userId, Comment = comment
        });

    /// <summary>Туристы по составу брони; возраст подобран так, чтобы категория на дату выезда совпала.</summary>
    private void AddTourists(Booking booking, DateOnly start, DateOnly end, bool withPassports)
    {
        string[] last = ["Рахимов", "Саидова", "Шарипов", "Назарова", "Алиев", "Юсупова"];
        string[] first = ["Фаррух", "Мадина", "Далер", "Зарина", "Рустам", "Шахноза"];
        var ages = Enumerable.Repeat(25 + _random.Next(0, 30), booking.AdultsCount)
            .Concat(Enumerable.Repeat(6, booking.ChildrenCount))
            .Concat(Enumerable.Repeat(1, booking.InfantsCount));
        var index = 0;
        foreach (var age in ages)
        {
            var birth = start.AddYears(-age).AddDays(-30 - index);
            booking.Tourists.Add(new BookingTourist
            {
                Id = Guid.NewGuid(),
                BookingId = booking.Id,
                LastName = last[(index + _random.Next(0, 3)) % last.Length],
                FirstName = first[index % first.Length],
                BirthDate = birth,
                Category = BookingRules.CategoryFor(birth, start),
                PassportNumber = withPassports ? $"P{_random.Next(1_000_000, 9_999_999)}" : null,
                PassportExpiry = withPassports ? end.AddYears(3) : null
            });
            index++;
        }
    }
}
