using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Pricing;

namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Расчёт стоимости (раздел 5). Им пользуются и калькулятор, и создание/изменение брони.</summary>
public interface IPriceCalculator
{
    /// <summary>POST /pricing/calculate — цена без создания брони (ФТ-6.1).</summary>
    Task<GenericResponse<PriceCalculationDto>> CalculateAsync(CalculatePriceDto dto, CancellationToken ct);

    /// <summary>Расчёт по проверенному запросу: читает выезд, номер, питание, услуги и историю клиента из БД.</summary>
    Task<PriceQuote> QuoteAsync(PriceRequest request, CancellationToken ct);
}
