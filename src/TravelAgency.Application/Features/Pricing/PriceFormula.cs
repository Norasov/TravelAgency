using TravelAgency.Application.Common;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Pricing;

/// <summary>
/// Формула раздела 5 без обращения к БД — её используют PriceCalculator (калькулятор и брони) и тесты.
/// Каждая часть округляется до целого (AwayFromZero), все вычисления — в decimal.
/// </summary>
public class PriceFormula(PricingOptions options)
{
    public PriceBreakdown Calculate(PriceInput input)
    {
        var result = new PriceBreakdown
        {
            // Шаг 1. P = A + 0.7 × C; места списываются A + C, младенцы бесплатно и без места.
            Persons = input.Adults + options.ChildCoefficient * input.Children,
            Seats = input.Adults + input.Children
        };

        // Шаг 2. Base = BasePrice × k_season × k_room × P; Meal = M × N × P.
        result.BaseAmount = Money.Round(input.BasePrice * input.SeasonCoefficient * input.RoomCoefficient * result.Persons);
        result.MealAmount = Money.Round(input.MealPricePerNight * input.Nights * result.Persons);

        // Шаг 3. Услуги по типу цены.
        foreach (var service in input.Services)
        {
            var quantity = service.PriceType switch
            {
                ExtraServicePriceType.PerBooking => 1,
                ExtraServicePriceType.PerPerson => result.Seats,
                ExtraServicePriceType.PerPersonPerDay => result.Seats * (input.Nights + 1),
                _ => throw new ArgumentOutOfRangeException(nameof(input), service.PriceType, "Неизвестный тип цены услуги")
            };
            result.Services.Add(new ServiceLine
            {
                ExtraServiceId = service.Id,
                Name = service.Name,
                PriceType = service.PriceType,
                UnitPrice = service.Price,
                Quantity = quantity,
                Amount = Money.Round(service.Price * quantity)
            });
        }
        result.ServicesAmount = result.Services.Sum(s => s.Amount);

        // Шаг 4. Скидка: d = min(max(d_early, d_loyal, d_group) + d_manual; 15%).
        result.Subtotal = result.BaseAmount + result.MealAmount + result.ServicesAmount;
        result.Discounts = CollectDiscounts(input, result.Seats);
        result.DiscountPercent = Math.Min(
            result.Discounts.Where(d => d.Applied).Sum(d => d.Percent),
            options.MaxTotalDiscountPercent);
        result.DiscountAmount = Money.Percent(result.Subtotal, result.DiscountPercent);
        result.Total = result.Subtotal - result.DiscountAmount;

        // Предоплата 30%, или 100%, если до выезда меньше 14 дней (6.1 п.4).
        result.PrepaymentPercent = PrepaymentPercentFor(input.DaysBeforeStart);
        result.Prepayment = Money.Percent(result.Total, result.PrepaymentPercent);

        return result;
    }

    /// <summary>Процент предоплаты по числу дней до начала (общее правило для туров и гостевых домов).</summary>
    public decimal PrepaymentPercentFor(int daysBeforeStart) =>
        daysBeforeStart < options.FullPrepaymentDaysThreshold ? 100m : options.PrepaymentPercent;

    private List<DiscountLine> CollectDiscounts(PriceInput input, int seats)
    {
        var earlyDays = input.IsDomestic ? options.DomesticEarlyBookingDays : options.EarlyBookingDays;
        var automatic = new List<DiscountLine>();
        if (input.DaysBeforeStart >= earlyDays)
        {
            automatic.Add(new DiscountLine { Code = "early", Name = $"Раннее бронирование ({earlyDays}+ дней)", Percent = options.EarlyBookingPercent });
        }
        if (input.CompletedBookings >= options.LoyalCompletedBookings)
        {
            automatic.Add(new DiscountLine { Code = "loyal", Name = "Постоянный клиент", Percent = options.LoyalPercent });
        }
        if (seats >= options.GroupMinPersons)
        {
            automatic.Add(new DiscountLine { Code = "group", Name = $"Группа от {options.GroupMinPersons} человек", Percent = options.GroupPercent });
        }

        // Автоматические скидки не складываются: применяется наибольшая (при равенстве — первая по порядку).
        var best = automatic.OrderByDescending(d => d.Percent).FirstOrDefault();
        if (best is not null)
        {
            best.Applied = true;
        }

        if (input.ManualDiscountPercent > 0)
        {
            automatic.Add(new DiscountLine { Code = "manual", Name = "Ручная скидка менеджера", Percent = input.ManualDiscountPercent, Applied = true });
        }
        return automatic;
    }
}
