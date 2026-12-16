using Microsoft.AspNetCore.Authorization;
using TravelAgency.Application.Identity;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;

namespace TravelAgency.WebApi.Controllers;

/// <summary>
/// Общий контроллер справочника (7.2): чтение — всем, изменение — только Admin.
/// Конкретные справочники задают маршрут и сервис.
/// </summary>
public abstract class DictionaryControllerBase<TListItem, TDto, TCreate, TUpdate>(
    ICrudService<TListItem, TDto, TCreate, TUpdate> service) : ApiControllerBase
{
    /// <summary>Весь справочник (для фильтров; отдаётся из кэша).</summary>
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<List<TListItem>>>> GetAll(CancellationToken ct) =>
        Reply(await service.GetAllAsync(ct));

    /// <summary>Карточка записи справочника.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<TDto>>> GetById(Guid id, CancellationToken ct) =>
        Reply(await service.GetByIdAsync(id, ct));

    /// <summary>Создать запись (Admin). Кэш справочника сбрасывается.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<TDto>>> Create(TCreate dto, CancellationToken ct) =>
        Reply(await service.CreateAsync(dto, ct));

    /// <summary>Изменить запись (Admin). Кэш справочника сбрасывается.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpPut("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse<TDto>>> Update(Guid id, TUpdate dto, CancellationToken ct) =>
        Reply(await service.UpdateAsync(id, dto, ct));

    /// <summary>Удалить запись (Admin). Запись, на которую ссылаются другие данные, удалить нельзя — 409.</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<GenericResponse>> Delete(Guid id, CancellationToken ct) =>
        Reply(await service.DeleteAsync(id, ct));
}
