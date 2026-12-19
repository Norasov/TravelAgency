using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Tours;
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
    IOptions<LocalizationOptions> localization,
    ICurrencyService currencies,
    ILogger<PriceCalculator> logger) : IPriceCalculator
{
    private readonly PricingOptions _options = pricingOptions.Value;
    private readonly string _home = localization.Value.HomeCountry;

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
        var pricer = await currencies.GetPricerAsync(ct);
        return GenericResponse<PriceCalculationDto>.Ok(new PriceCalculationDto
        {
            DepartureId = d.DepartureId,
            TourTitle = d.TourTitle,
            BasePriceOriginal = d.BasePriceOriginal,
            BasePriceCurrency = d.BasePriceCurrency,
            ExchangeRate = d.ExchangeRate,
            ApproxPrices = pricer.For(b.Total),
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

        var visible = TourRules.PubliclyVisible;
        var domestic = TourRules.Domestic(_home);
        var departure = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == request.DepartureId)
            .Select(d => new
            {
                d.Id, d.TourId, d.StartDate, d.EndDate, d.SeasonCoefficient, d.Status,
                d.Tour!.Title, d.Tour.TitleEn, d.Tour.TitleTg, d.Tour.Nights, d.Tour.BasePrice, d.Tour.IsActive, d.Tour.HotelId, d.Tour.PartnerId,
                d.Tour.MeetingPoint, d.Tour.BasePriceCurrency,
                Rate = d.Tour.Currency!.RateToTjs,
                RateUpdatedAt = d.Tour.Currency.UpdatedAt,
                PartnerCommission = d.Tour.Partner != null ? (decimal?)d.Tour.Partner.CommissionPercent : null,
                Visible = db.Tours.Where(t => t.Id == d.TourId).Any(visible),
                IsDomestic = db.Tours.Where(t => t.Id == d.TourId).Any(domestic)
            })
            .FirstOrDefaultAsync(ct);
        // Тур на модерации или заблокированного партнёра виден только сотрудникам и самому партнёру (ФТ-11.4, 11.6).
        if (departure is null || (!departure.Visible && !currentUser.IsStaff &&
                                  (departure.PartnerId is null || departure.PartnerId != currentUser.PartnerId)))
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
        else if (departure.HotelId is not null)
        {
            return PriceQuote.Fail("Выберите тип номера");
        }
        if (departure.HotelId is null && request.RoomTypeId is not null)
        {
            // ФТ-12.3: у тура без отеля RoomTypeId пустой, k_room = 1.00.
            return PriceQuote.Fail("У этого тура нет отеля — тип номера не выбирается");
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

        // ФТ-14.6: BasePrice тура в валюте туроператора переводится в сомони по текущему курсу без округления
        // (округляется только итог формулы). У существующей брони — курс и цена, зафиксированные при оформлении.
        var frozen = request.Frozen ?? new FrozenBasePrice(departure.BasePrice, departure.BasePriceCurrency, departure.Rate);
        if (request.Frozen is null)
        {
            await currencies.WarnIfStaleAsync(departure.BasePriceCurrency, departure.RateUpdatedAt, ct);
        }

        var daysBefore = departure.StartDate.DayNumber - clock.Today.DayNumber;
        var input = new PriceInput
        {
            BasePrice = frozen.Original * frozen.ExchangeRate,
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
            IsDomestic = departure.IsDomestic
        };

        var breakdown = new PriceFormula(_options).Calculate(input);
        logger.LogDebug(
            "Расчёт цены выезда {DepartureId}: P={Persons}, Base={Base}, Meal={Meal}, Services={Services}, Subtotal={Subtotal}, Discount={DiscountPercent}% = {Discount}, Total={Total}, Prepay={Prepay}",
            departure.Id, breakdown.Persons, breakdown.BaseAmount, breakdown.MealAmount, breakdown.ServicesAmount,
            breakdown.Subtotal, breakdown.DiscountPercent, breakdown.DiscountAmount, breakdown.Total, breakdown.Prepayment);

        var title = AppLanguage.IsTajik && departure.TitleTg != null ? departure.TitleTg
            : AppLanguage.IsEnglish && departure.TitleEn != null ? departure.TitleEn : departure.Title;
        var snapshot = new DepartureSnapshot(departure.Id, departure.TourId, title, departure.StartDate,
            departure.EndDate, departure.Nights, daysBefore, departure.IsDomestic, frozen.Original, frozen.Currency, frozen.ExchangeRate,
            departure.PartnerId, departure.PartnerCommission ?? Commission.AgencyPercent, departure.MeetingPoint);
        return new PriceQuote(breakdown, snapshot, null, 0);
    }
}
