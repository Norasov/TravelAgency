using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using TravelAgency.Application.Identity;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Clients;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Клиенты агентства (Manager, Admin).</summary>
[Authorize(Policy = Policies.ActiveStaffOnly)]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/clients")]
public class ClientsController(IClientService service) : ApiControllerBase
{
    /// <summary>Список клиентов: поиск по ФИО, телефону, email; сортировка (name, createdAt, birthDate); пагинация.</summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResponse<ClientListItemDto>>> GetList([FromQuery] ClientFilter filter, CancellationToken ct) =>
        Reply(await service.GetListAsync(filter, ct));

    /// <summary>Карточка клиента: данные, брони, сумма покупок, число завершённых поездок.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<ClientDto>>> GetById(Guid id, CancellationToken ct) =>
        Reply(await service.GetByIdAsync(id, ct));

    /// <summary>Брони клиента (с пагинацией).</summary>
    [HttpGet("{id:guid}/bookings")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<BookingListItemDto>>> GetBookings(Guid id, [FromQuery] PagedFilter filter, CancellationToken ct) =>
        Reply(await service.GetBookingsAsync(id, filter, ct));

    /// <summary>Создать клиента. Телефон — в любом виде, без кода страны считается таджикским.</summary>
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<ClientDto>>> Create(CreateClientDto dto, CancellationToken ct) =>
        Reply(await service.CreateAsync(dto, ct));

    /// <summary>Изменить клиента.</summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<ClientDto>>> Update(Guid id, UpdateClientDto dto, CancellationToken ct) =>
        Reply(await service.UpdateAsync(id, dto, ct));

    /// <summary>Мягкое удаление. Клиента с активными бронями удалить нельзя — 409.</summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse>> Delete(Guid id, CancellationToken ct) =>
        Reply(await service.DeleteAsync(id, ct));
}
