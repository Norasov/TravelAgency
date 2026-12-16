using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Pricing;
using TravelAgency.Application.Identity;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

/// <summary>
/// Единственное место расчёта цены (раздел 5): собирает входные данные из БД и передаёт их в <see cref="PriceFormula"/>.
/// Scoped — читает из БД число завершённых поездок клиента для скидки (2.3).
/// </summary>
public class PriceCalculator(
    IAppDbContext db,
    ICurrentUser currentUser,
    IDateTimeProvider clock,
    IOptions<PricingOptions> pricingOptions,
    ILogger<PriceCalculator> logger) : IPriceCalculator
{
    private readonly PricingOptions _options = pricingOptions.Value;

    public async Task<GenericResponse<PriceCalculationDto>> CalculateAsync(CalculatePriceDto dto, CancellationToken ct)
    {
        if (dto.ManualDiscountPercent != 0 && !currentUser.IsStaff)
        {
            return GenericResponse<PriceCalculationDto>.Fail("Ручную скидку может указать только менеджер");
        }

        // Клиент считает цену только для себя: ClientId — из токена. Чужой ClientId принимается только от сотрудника.
        Guid? clientId = null;
        if (currentUser.IsStaff)
        {
            clientId = dto.ClientId;
        }
        else if (currentUser.ClientId is { } claimed && currentUser.UserId is { } userId)
        {
            clientId = await db.Clients.Where(c => c.Id == claimed && c.UserId == userId).Select(c => (Guid?)c.Id).FirstOrDefaultAsync(ct);
        }

        var quote = await QuoteAsync(new PriceRequest(dto.DepartureId, dto.RoomTypeId, dto.MealPlanId, dto.Adults,
            dto.Children, dto.Infants, dto.ExtraServiceIds, clientId, dto.ManualDiscountPercent), ct);
        if (!quote.IsSuccess)
        {
            return GenericResponse<PriceCalculationDto>.Fail(quote.Error!, quote.ErrorCode);
        }

        var b = quote.Breakdown!;
        var d = quote.Departure!;
        return GenericResponse<PriceCalculationDto>.Ok(new PriceCalculationDto
        {
            DepartureId = d.DepartureId,
            TourTitle = d.TourTitle,
            StartDate = d.StartDate,
            EndDate = d.EndDate,
            Nights = d.Nights,
            DaysBeforeStart = d.DaysBeforeStart,
            Persons = b.Persons,
            Seats = b.Seats,
            BaseAmount = b.BaseAmount,
            MealAmount = b.MealAmount,
            ServicesAmount = b.ServicesAmount,
            Services = b.Services,
            Subtotal = b.Subtotal,
            Discounts = b.Discounts,
            DiscountPercent = b.DiscountPercent,
            DiscountAmount = b.DiscountAmount,
            Total = b.Total,
            PrepaymentPercent = b.PrepaymentPercent,
            Prepayment = b.Prepayment
        }, "Стоимость рассчитана");
    }

    public async Task<PriceQuote> QuoteAsync(PriceRequest request, CancellationToken ct)
    {
        if (request.ManualDiscountPercent < 0 || request.ManualDiscountPercent > _options.MaxManualPercent)
        {
            return PriceQuote.Fail($"Ручная скидка — от 0 до {_options.MaxManualPercent}%");
        }
        if (request.Adults < 1)
        {
            return PriceQuote.Fail("Нужен хотя бы один взрослый");
        }

        var departure = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == request.DepartureId)
            .Select(d => new
            {
                d.Id, d.TourId, d.StartDate, d.EndDate, d.SeasonCoefficient, d.Status,
                d.Tour!.Title, d.Tour.Nights, d.Tour.BasePrice, d.Tour.IsActive
            })
            .FirstOrDefaultAsync(ct);
        if (departure is null)
        {
            return PriceQuote.Fail("Выезд не найден", 404);
        }
        if (departure.Status is DepartureStatus.Cancelled or DepartureStatus.Completed || !departure.IsActive)
        {
            return PriceQuote.Fail("Выезд недоступен для бронирования", 409);
        }

        var roomCoefficient = 1.00m;
        if (request.RoomTypeId is { } roomTypeId)
        {
            var coefficient = await db.RoomTypes.Where(r => r.Id == roomTypeId).Select(r => (decimal?)r.PriceCoefficient).FirstOrDefaultAsync(ct);
            if (coefficient is null)
            {
                return PriceQuote.Fail("Тип номера не найден");
            }
            roomCoefficient = coefficient.Value;
        }
        else
        {
            return PriceQuote.Fail("Выберите тип номера");
        }

        var mealPrice = 0m;
        if (request.MealPlanId is { } mealPlanId)
        {
            var price = await db.MealPlans.Where(m => m.Id == mealPlanId).Select(m => (decimal?)m.PricePerNight).FirstOrDefaultAsync(ct);
            if (price is null)
            {
                return PriceQuote.Fail("Тип питания не найден");
            }
            mealPrice = price.Value;
        }

        var serviceIds = request.ExtraServiceIds.Distinct().ToList();
        var services = await db.ExtraServices.AsNoTracking()
            .Where(s => serviceIds.Contains(s.Id) && s.IsActive)
            .OrderBy(s => s.Name)
            .Select(s => new ServicePrice(s.Id, s.Name, s.PriceType, s.Price))
            .ToListAsync(ct);
        if (services.Count != serviceIds.Count)
        {
            return PriceQuote.Fail("Одна или несколько услуг не найдены или неактивны");
        }

        var completed = request.ClientId is { } clientId
            ? await db.Bookings.CountAsync(b => b.ClientId == clientId && b.Status == BookingStatus.Completed, ct)
            : 0;

        var daysBefore = departure.StartDate.DayNumber - clock.Today.DayNumber;
        var input = new PriceInput
        {
            BasePrice = departure.BasePrice,
            Nights = departure.Nights,
            SeasonCoefficient = departure.SeasonCoefficient,
            RoomCoefficient = roomCoefficient,
            MealPricePerNight = mealPrice,
            Adults = request.Adults,
            Children = request.Children,
            Infants = request.Infants,
            Services = services,
            DaysBeforeStart = daysBefore,
            CompletedBookings = completed,
            ManualDiscountPercent = request.ManualDiscountPercent,
            IsDomestic = false
        };

        var breakdown = new PriceFormula(_options).Calculate(input);
        logger.LogDebug(
            "Расчёт цены выезда {DepartureId}: P={Persons}, Base={Base}, Meal={Meal}, Services={Services}, Subtotal={Subtotal}, Discount={DiscountPercent}% = {Discount}, Total={Total}, Prepay={Prepay}",
            departure.Id, breakdown.Persons, breakdown.BaseAmount, breakdown.MealAmount, breakdown.ServicesAmount,
            breakdown.Subtotal, breakdown.DiscountPercent, breakdown.DiscountAmount, breakdown.Total, breakdown.Prepayment);

        var snapshot = new DepartureSnapshot(departure.Id, departure.TourId, departure.Title, departure.StartDate,
            departure.EndDate, departure.Nights, daysBefore, IsDomestic: false, departure.BasePrice, "TJS", 1m);
        return new PriceQuote(breakdown, snapshot, null, 0);
    }
}
