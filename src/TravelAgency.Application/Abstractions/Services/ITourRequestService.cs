using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.TourRequests;

namespace TravelAgency.Application.Abstractions.Services;

public interface ITourRequestService
{
    Task<GenericResponse<TourRequestDto>> CreateAsync(CreateTourRequestDto input, CancellationToken ct);
    Task<PagedResponse<TourRequestDto>> GetListAsync(PagedFilter filter, string? status, CancellationToken ct);
    Task<GenericResponse<TourRequestDto>> ChangeStatusAsync(Guid id, ChangeTourRequestStatusDto input, CancellationToken ct);
}
