using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Departures;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Выезды туров.</summary>
[Route("api/v1/departures")]
public class DeparturesController(IDepartureService departures) : ApiControllerBase
{
    /// <summary>Изменить число мест и сезонный коэффициент (Manager). Места нельзя уменьшить ниже забронированных — 409.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<DepartureDto>>> Update(Guid id, UpdateDepartureDto dto, CancellationToken ct) =>
        Reply(await departures.UpdateAsync(id, dto, ct));
}
