using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Currencies;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Валюты и курсы к сомони (ФТ-14.5). Оплата принимается только в сомони (ФТ-14.4).</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/currencies")]
public class CurrenciesController(ICurrencyService currencies) : ApiControllerBase
{
    /// <summary>Список валют с курсами (из кэша). IsStale — курс старше Currency:MaxRateAgeHours.</summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<List<CurrencyDto>>>> GetAll(CancellationToken ct) =>
        Reply(await currencies.GetAllAsync(ct));

    /// <summary>Новый курс валюты к сомони (Admin): сколько сомони за 1 USD, RUB или EUR. Старые брони не меняются.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpPut("{code}/rate")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<CurrencyDto>>> UpdateRate(string code, UpdateRateDto dto, CancellationToken ct) =>
        Reply(await currencies.UpdateRateAsync(code, dto, ct));
}
