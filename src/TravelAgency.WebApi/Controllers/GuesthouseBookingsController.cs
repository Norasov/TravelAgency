using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Guesthouses;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Брони гостевых домов. Клиент видит и отменяет только свои; чужая бронь — 404.</summary>
[Authorize]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/guesthouse-bookings")]
public class GuesthouseBookingsController(IGuesthouseBookingService bookings) : ApiControllerBase
{
    /// <summary>Все брони с фильтром (Manager).</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<GuesthouseBookingListItemDto>>> GetList([FromQuery] GuesthouseBookingFilter filter, CancellationToken ct) =>
        Reply(await bookings.GetListAsync(filter, ct));

    /// <summary>Свои брони (Client).</summary>
    [Authorize(Roles = Roles.Client)]
    [HttpGet("my")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<GuesthouseBookingListItemDto>>> GetMy([FromQuery] PagedFilter filter, CancellationToken ct) =>
        Reply(await bookings.GetMyAsync(filter, ct));

    /// <summary>
    /// Создать бронь (Manager — на любого клиента, Client — только на себя). Total = цена за ночь × ночи × комнаты.
    /// Нет свободной комнаты хотя бы на одну ночь — 409, ни одна ночь не списывается. Срок предоплаты — 24 часа.
    /// </summary>
    [Authorize(Roles = Roles.Admin + "," + Roles.Manager + "," + Roles.Client)]
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<GuesthouseBookingDto>>> Create(CreateGuesthouseBookingDto dto, CancellationToken ct) =>
        Reply(await bookings.CreateAsync(dto, ct));

    /// <summary>Бронь с оплатами и историей.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<GuesthouseBookingDto>>> GetById(Guid id, CancellationToken ct) =>
        Reply(await bookings.GetByIdAsync(id, ct));

    /// <summary>Внести оплату (Manager): ≥ 30% → Confirmed, 100% → Paid. Переплата — 409.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpPost("{id:guid}/payments")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<GuesthouseBookingDto>>> AddPayment(Guid id, CreatePaymentDto dto, CancellationToken ct) =>
        Reply(await bookings.AddPaymentAsync(id, dto, ct));

    /// <summary>Штраф и возврат до отмены (Manager; Client — только своя бронь). Без записи в БД.</summary>
    [HttpGet("{id:guid}/cancel-preview")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<CancelBookingResultDto>>> CancelPreview(Guid id, CancellationToken ct) =>
        Reply(await bookings.PreviewCancelAsync(id, ct));

    /// <summary>Отмена (Manager или клиент — своя): штраф ≥7 дн. 0%, 2–6 дн. 30%, &lt;2 дн. 100%; комнаты возвращаются.</summary>
    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<CancelBookingResultDto>>> Cancel(Guid id, CancelBookingDto dto, CancellationToken ct) =>
        Reply(await bookings.CancelAsync(id, dto, ct));
}
