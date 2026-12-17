using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Clients;

namespace TravelAgency.Application.Abstractions.Services;

public interface IClientService
{
    /// <summary>Проверяет данные и собирает новую карточку клиента без сохранения (используется и регистрацией).</summary>
    Task<(TravelAgency.Domain.Entities.Client? Client, List<string> Errors)> PrepareNewAsync(CreateClientDto dto, CancellationToken ct);
    Task<PagedResponse<ClientListItemDto>> GetListAsync(ClientFilter filter, CancellationToken ct);
    Task<GenericResponse<ClientDto>> GetByIdAsync(Guid id, CancellationToken ct);
    Task<PagedResponse<BookingListItemDto>> GetBookingsAsync(Guid clientId, PagedFilter filter, CancellationToken ct);
    Task<GenericResponse<ClientDto>> CreateAsync(CreateClientDto dto, CancellationToken ct);
    Task<GenericResponse<ClientDto>> UpdateAsync(Guid id, UpdateClientDto dto, CancellationToken ct);
    Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<ClientPreferencesDto>> UpdatePreferencesAsync(ClientPreferencesDto dto, CancellationToken ct);
}
