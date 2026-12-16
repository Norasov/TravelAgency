using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using TravelAgency.Application.Identity;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Application.Features.Tours;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Каталог туров и управление турами.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/tours")]
public class ToursController(ITourService tours, IDepartureService departures) : ApiControllerBase
{
    /// <summary>
    /// Каталог: страна, направление, тип, даты от–до, цена от–до, ночи, звёзды, только со свободными местами.
    /// SortBy: price (по умолчанию), title, nights, date. Доступно без входа.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<TourListItemDto>>> GetCatalog([FromQuery] TourFilter filter, CancellationToken ct) =>
        Reply(await tours.GetCatalogAsync(filter, ct));

    /// <summary>Карточка тура с ближайшими выездами и ценой «от». Доступно без входа.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<TourDto>>> GetById(Guid id, CancellationToken ct) =>
        Reply(await tours.GetByIdAsync(id, ct));

    /// <summary>Создать тур (Manager). Отель должен быть в том же направлении.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<TourDto>>> Create(CreateTourDto dto, CancellationToken ct) =>
        Reply(await tours.CreateAsync(dto, ct));

    /// <summary>Изменить тур (Manager). Старые брони не пересчитываются.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<TourDto>>> Update(Guid id, UpdateTourDto dto, CancellationToken ct) =>
        Reply(await tours.UpdateAsync(id, dto, ct));

    /// <summary>Удалить тур без выездов (Manager).</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse>> Delete(Guid id, CancellationToken ct) =>
        Reply(await tours.DeleteAsync(id, ct));

    /// <summary>Выезды тура начиная с сегодняшнего дня. Доступно без входа.</summary>
    [HttpGet("{id:guid}/departures")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<List<DepartureListItemDto>>>> GetDepartures(Guid id, CancellationToken ct) =>
        Reply(await departures.GetByTourAsync(id, ct));

    /// <summary>Добавить выезд (Manager): дата начала, места, сезонный коэффициент. Дата окончания считается сама.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly)]
    [HttpPost("{id:guid}/departures")]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<DepartureDto>>> AddDeparture(Guid id, CreateDepartureDto dto, CancellationToken ct) =>
        Reply(await departures.CreateAsync(id, dto, ct));
}
