using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Dashboard;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Короткая сводка рабочего стола менеджера и администратора.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/dashboard")]
public class DashboardController(IDashboardService dashboards) : ApiControllerBase
{
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpGet("staff")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<StaffDashboardDto>>> Staff(CancellationToken ct) =>
        Reply(await dashboards.GetStaffAsync(ct));
}
