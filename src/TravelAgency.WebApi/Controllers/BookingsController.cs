using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using TravelAgency.Application.Identity;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Бронирование: оформление, туристы, оплаты, отмена.</summary>
[Authorize]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/bookings")]
public class BookingsController(
    IBookingService bookings,
    IBookingQueryService queries,
    ITouristService tourists,
    IPaymentService payments,
    IBookingCancellationService cancellation) : ApiControllerBase
{
    /// <summary>Список броней (Manager): статус, даты выезда, клиент, менеджер, направление, номер; пагинация.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResponse<BookingListItemDto>>> GetList([FromQuery] BookingFilter filter, CancellationToken ct) =>
        Reply(await queries.GetListAsync(filter, ct));

    /// <summary>Свои брони (Client).</summary>
    [Authorize(Roles = Roles.Client)]
    [HttpGet("my")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PagedResponse<BookingListItemDto>>> GetMy([FromQuery] PagedFilter filter, CancellationToken ct) =>
        Reply(await queries.GetMyAsync(filter, ct));

    /// <summary>
    /// Создать бронь (Manager, Client). Клиент бронирует только на себя — ClientId берётся из токена.
    /// Мест не хватает — 409.
    /// </summary>
    [Authorize(Roles = Roles.Admin + "," + Roles.Manager + "," + Roles.Client)]
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<BookingDto>>> Create(CreateBookingDto dto, CancellationToken ct) =>
        Reply(await bookings.CreateAsync(dto, ct));

    /// <summary>Детали брони: туристы, услуги, оплаты, история (Manager; Client — только своя, чужая — 404).</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<BookingDto>>> GetById(Guid id, CancellationToken ct) =>
        Reply(await queries.GetByIdAsync(id, ct));

    /// <summary>Изменить бронь (Manager, только статус New) с пересчётом цены.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<BookingDto>>> Update(Guid id, UpdateBookingDto dto, CancellationToken ct) =>
        Reply(await bookings.UpdateAsync(id, dto, ct));

    /// <summary>Список туристов (Manager; Client — своя бронь). Категории считаются по возрасту на дату выезда.</summary>
    [HttpPut("{id:guid}/tourists")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<BookingDto>>> UpdateTourists(Guid id, UpdateTouristsDto dto, CancellationToken ct) =>
        Reply(await tourists.UpdateTouristsAsync(id, dto, ct));

    /// <summary>Внести оплату (Manager). ≥ 30% → Confirmed, 100% → Paid; переплата — 409.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpPost("{id:guid}/payments")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<BookingDto>>> AddPayment(Guid id, CreatePaymentDto dto, CancellationToken ct) =>
        Reply(await payments.AddPaymentAsync(id, dto, ct));

    /// <summary>Штраф и возврат до отмены (Manager; Client — только своя бронь). Без записи в БД.</summary>
    [HttpGet("{id:guid}/cancel-preview")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<CancelBookingResultDto>>> CancelPreview(Guid id, CancellationToken ct) =>
        Reply(await cancellation.PreviewCancelAsync(id, ct));

    /// <summary>Отмена с причиной (Manager; Client — своя): штраф по дням до выезда и возврат.</summary>
    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<CancelBookingResultDto>>> Cancel(Guid id, CancelBookingDto dto, CancellationToken ct) =>
        Reply(await cancellation.CancelBookingAsync(id, dto, ct));
}
