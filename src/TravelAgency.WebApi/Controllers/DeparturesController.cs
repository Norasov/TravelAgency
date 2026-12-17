using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using TravelAgency.Application.Identity;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Departures;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Выезды туров.</summary>
[Authorize(Policy = Policies.StaffOrApprovedPartner)]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/departures")]
public class DeparturesController(IDepartureService departures, IBookingCancellationService cancellation) : ApiControllerBase
{
    /// <summary>Отмена выезда (Manager или партнёр — свой выезд): все активные брони → Cancelled без штрафа, полный возврат, письма клиентам и партнёру.</summary>
    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<DepartureDto>>> Cancel(Guid id, CancelDepartureDto dto, CancellationToken ct) =>
        Reply(await cancellation.CancelDepartureAsync(id, dto, ct));

    /// <summary>Изменить число мест и сезонный коэффициент (Manager или партнёр — свой выезд). Места нельзя уменьшить ниже забронированных — 409.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<DepartureDto>>> Update(Guid id, UpdateDepartureDto dto, CancellationToken ct) =>
        Reply(await departures.UpdateAsync(id, dto, ct));
}
