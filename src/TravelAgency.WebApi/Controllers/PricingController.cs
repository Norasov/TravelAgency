using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Pricing;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Калькулятор стоимости.</summary>
[Route("api/v1/pricing")]
public class PricingController(IPriceCalculator calculator) : ApiControllerBase
{
    /// <summary>
    /// Расчёт стоимости без создания брони (ФТ-6.1): проживание и перелёт, питание, услуги, скидки, итого, предоплата.
    /// Доступно без входа. Ручную скидку может указать только менеджер.
    /// </summary>
    [HttpPost("calculate")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<PriceCalculationDto>>> Calculate(CalculatePriceDto dto, CancellationToken ct) =>
        Reply(await calculator.CalculateAsync(dto, ct));
}
