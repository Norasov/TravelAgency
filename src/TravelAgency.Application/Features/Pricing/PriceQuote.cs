namespace TravelAgency.Application.Features.Pricing;

/// <summary>Запрос цены от сервиса броней или калькулятора (уже проверенные права).</summary>
public record PriceRequest(
    Guid DepartureId,
    Guid? RoomTypeId,
    Guid? MealPlanId,
    int Adults,
    int Children,
    int Infants,
    IReadOnlyCollection<Guid> ExtraServiceIds,
    Guid? ClientId,
    decimal ManualDiscountPercent,
    FrozenBasePrice? Frozen = null);

/// <summary>Цена и курс, зафиксированные в брони (ФТ-14.6, правило 3.6): при изменении состава брони не меняются.</summary>
public record FrozenBasePrice(decimal Original, string Currency, decimal ExchangeRate);

/// <summary>Сведения о выезде, на который считалась цена.</summary>
public record DepartureSnapshot(
    Guid DepartureId,
    Guid TourId,
    string TourTitle,
    DateOnly StartDate,
    DateOnly EndDate,
    int Nights,
    int DaysBeforeStart,
    bool IsDomestic,
    decimal BasePriceOriginal,
    string BasePriceCurrency,
    decimal ExchangeRate,
    Guid? PartnerId = null,
    decimal CommissionPercent = 100m,
    string? MeetingPoint = null);

/// <summary>Результат расчёта: либо ошибка с кодом, либо разбивка и снимок выезда.</summary>
public record PriceQuote(PriceBreakdown? Breakdown, DepartureSnapshot? Departure, string? Error, int ErrorCode)
{
    public bool IsSuccess => Error is null;
    public static PriceQuote Fail(string error, int code = 400) => new(null, null, error, code);
}
