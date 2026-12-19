using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Application.Features.Tours;

namespace TravelAgency.Application.Abstractions.Services;

public interface ITourService
{
    Task<PagedResponse<PendingModerationItemDto>> GetPendingAsync(Common.Filters.PagedFilter filter, CancellationToken ct);
    Task<PagedResponse<TourListItemDto>> GetStaffListAsync(StaffTourFilter filter, CancellationToken ct);
    Task<PagedResponse<TourListItemDto>> GetCatalogAsync(TourFilter filter, CancellationToken ct);
    Task<GenericResponse<TourDto>> GetByIdAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<TourDto>> CreateAsync(CreateTourDto dto, CancellationToken ct);
    Task<GenericResponse<TourDto>> UpdateAsync(Guid id, UpdateTourDto dto, CancellationToken ct);
    Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<TourDto>> ModerateAsync(Guid id, ModerationDto dto, CancellationToken ct);
    Task<GenericResponse<List<PartnerTourDto>>> GetMyToursAsync(CancellationToken ct);
}

public interface IDepartureService
{
    Task<GenericResponse<List<DepartureListItemDto>>> GetByTourAsync(Guid tourId, CancellationToken ct);
    Task<GenericResponse<DepartureDto>> CreateAsync(Guid tourId, CreateDepartureDto dto, CancellationToken ct);
    Task<GenericResponse<DepartureDto>> UpdateAsync(Guid id, UpdateDepartureDto dto, CancellationToken ct);
}
