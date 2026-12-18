using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.TourRequests;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/tour-requests")]
public class TourRequestsController(ITourRequestService service) : ApiControllerBase
{
    [AllowAnonymous]
    [HttpPost]
    public async Task<ActionResult<GenericResponse<TourRequestDto>>> Create(CreateTourRequestDto input, CancellationToken ct) =>
        Reply(await service.CreateAsync(input, ct));

    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpGet]
    public async Task<ActionResult<PagedResponse<TourRequestDto>>> List([FromQuery] PagedFilter filter, [FromQuery] string? status, CancellationToken ct) =>
        Reply(await service.GetListAsync(filter, status, ct));

    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpPatch("{id:guid}/status")]
    public async Task<ActionResult<GenericResponse<TourRequestDto>>> ChangeStatus(Guid id, ChangeTourRequestStatusDto input, CancellationToken ct) =>
        Reply(await service.ChangeStatusAsync(id, input, ct));
}
