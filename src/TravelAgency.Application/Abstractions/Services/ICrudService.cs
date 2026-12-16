using TravelAgency.Application.Common.Responses;

namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Общий набор операций справочника: список (из кэша), карточка, создание, изменение, удаление.</summary>
public interface ICrudService<TListItem, TDto, in TCreate, in TUpdate>
{
    Task<GenericResponse<List<TListItem>>> GetAllAsync(CancellationToken ct);
    Task<GenericResponse<TDto>> GetByIdAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<TDto>> CreateAsync(TCreate dto, CancellationToken ct);
    Task<GenericResponse<TDto>> UpdateAsync(Guid id, TUpdate dto, CancellationToken ct);
    Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct);
}
