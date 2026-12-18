using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Dashboard;

namespace TravelAgency.Application.Abstractions.Services;

public interface IDashboardService
{
    Task<GenericResponse<StaffDashboardDto>> GetStaffAsync(CancellationToken ct);
    Task<GenericResponse<PartnerDashboardDto>> GetPartnerAsync(CancellationToken ct);
}
