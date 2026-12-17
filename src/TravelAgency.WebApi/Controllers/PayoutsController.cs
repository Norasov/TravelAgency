using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Payouts;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Выплаты партнёрам (Admin). Выплаты создаёт PartnerPayoutJob 1-го числа за прошлый месяц.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/payouts")]
[Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
public class PayoutsController(IPayoutService payouts) : ApiControllerBase
{
    /// <summary>Выплаты за период с фильтром по партнёру и статусу; с реквизитами партнёра.</summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<PartnerPayoutDto>>> GetList([FromQuery] PayoutFilter filter, CancellationToken ct) =>
        Reply(await payouts.GetListAsync(filter, ct));

    /// <summary>Отметить выплату выполненной (деньги переведены вне системы). Партнёр получает письмо. Повторно — 409.</summary>
    [HttpPatch("{id:guid}/paid")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<PartnerPayoutDto>>> MarkPaid(Guid id, CancellationToken ct) =>
        Reply(await payouts.MarkPaidAsync(id, ct));
}
