using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Users;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Сотрудники и блокировка пользователей (Admin).</summary>
[Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/users")]
public class UsersController(IUserService users) : ApiControllerBase
{
    /// <summary>Список пользователей: поиск, роль, активность, пагинация.</summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResponse<UserDto>>> GetList([FromQuery] UserFilter filter, CancellationToken ct) =>
        Reply(await users.GetListAsync(filter, ct));

    /// <summary>Создать сотрудника с ролью Admin или Manager.</summary>
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<GenericResponse<UserDto>>> Create(CreateStaffDto dto, CancellationToken ct) =>
        Reply(await users.CreateStaffAsync(dto, ct));

    /// <summary>Заблокировать или разблокировать пользователя. Его токены сразу перестают приниматься.</summary>
    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<UserDto>>> SetStatus(Guid id, UpdateUserStatusDto dto, CancellationToken ct) =>
        Reply(await users.SetStatusAsync(id, dto, ct));
}
