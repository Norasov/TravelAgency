using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Features.Guesthouses;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Гостевые дома: каталог без входа, дома и комнаты одобренного партнёра, модерация Admin, календарь.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/guesthouses")]
public class GuesthousesController(IGuesthouseService guesthouses) : ApiControllerBase
{
    /// <summary>Очередь гостевых домов на модерации. Только активный администратор.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpGet("pending")]
    public async Task<ActionResult<PagedResponse<PendingModerationItemDto>>> GetPending([FromQuery] PagedFilter filter, CancellationToken ct) =>
        Reply(await guesthouses.GetPendingAsync(filter, ct));
    /// <summary>Каталог: направление, даты заезда/выезда, гости, цена за ночь от–до, завтрак, только свободные. SortBy: price, name.</summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<PagedResponse<GuesthouseListItemDto>>> GetCatalog([FromQuery] GuesthouseFilter filter, CancellationToken ct) =>
        Reply(await guesthouses.GetCatalogAsync(filter, ct));

    /// <summary>Карточка дома со свободными комнатами на даты. Телефон — только после оплаты брони.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<GuesthouseDto>>> GetById(Guid id, [FromQuery] DateOnly? checkIn, [FromQuery] DateOnly? checkOut,
        CancellationToken ct) =>
        Reply(await guesthouses.GetByIdAsync(id, checkIn, checkOut, ct));

    /// <summary>Добавить свой дом (партнёр GuesthouseOwner). Попадает в каталог после одобрения Admin.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<GuesthouseDto>>> Create(CreateGuesthouseDto dto, CancellationToken ct) =>
        Reply(await guesthouses.CreateAsync(dto, ct));

    /// <summary>Изменить свой дом. Чужой — 404.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<GuesthouseDto>>> Update(Guid id, UpdateGuesthouseDto dto, CancellationToken ct) =>
        Reply(await guesthouses.UpdateAsync(id, dto, ct));

    /// <summary>Удалить свой дом без броней.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse>> Delete(Guid id, CancellationToken ct) =>
        Reply(await guesthouses.DeleteAsync(id, ct));

    /// <summary>Модерация дома (Admin): Approved или Rejected с причиной.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpPatch("{id:guid}/moderation")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<GuesthouseDto>>> Moderate(Guid id, ModerationDto dto, CancellationToken ct) =>
        Reply(await guesthouses.ModerateAsync(id, dto, ct));

    /// <summary>Добавить тип комнаты в свой дом: вместимость 1–10, количество, цена за ночь.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpPost("{id:guid}/rooms")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<GuesthouseRoomDto>>> AddRoom(Guid id, CreateRoomDto dto, CancellationToken ct) =>
        Reply(await guesthouses.AddRoomAsync(id, dto, ct));

    /// <summary>Изменить комнату. Количество нельзя уменьшить ниже занятых на будущие даты — 409.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpPut("{id:guid}/rooms/{roomId:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<GuesthouseRoomDto>>> UpdateRoom(Guid id, Guid roomId, UpdateRoomDto dto, CancellationToken ct) =>
        Reply(await guesthouses.UpdateRoomAsync(id, roomId, dto, ct));

    /// <summary>Удалить комнату без броней.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpDelete("{id:guid}/rooms/{roomId:guid}")]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse>> DeleteRoom(Guid id, Guid roomId, CancellationToken ct) =>
        Reply(await guesthouses.DeleteRoomAsync(id, roomId, ct));

    /// <summary>Загрузка комнат по ночам (по умолчанию 60 дней вперёд): занято, закрыто, свободно. Партнёр — свой дом, Manager — любой.</summary>
    [Authorize(Policy = Policies.StaffOrApprovedPartner)]
    [HttpGet("{id:guid}/calendar")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<List<RoomCalendarDto>>>> GetCalendar(Guid id, [FromQuery] DateOnly? from, [FromQuery] DateOnly? to,
        CancellationToken ct) =>
        Reply(await guesthouses.GetCalendarAsync(id, from, to, ct));
}

/// <summary>Закрытие дат комнаты партнёром.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/rooms")]
[Authorize(Policy = Policies.ApprovedPartnerOnly)]
public class RoomsController(IGuesthouseService guesthouses) : ApiControllerBase
{
    /// <summary>Закрыть (BlockedCount > 0) или открыть (0) даты From–To. Закрыть сверх свободного остатка — 409.</summary>
    [HttpPut("{id:guid}/blocked-dates")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<RoomCalendarDto>>> BlockDates(Guid id, BlockDatesDto dto, CancellationToken ct) =>
        Reply(await guesthouses.BlockDatesAsync(id, dto, ct));
}
