using TravelAgency.Application.Features.Share;

namespace TravelAgency.Application.Abstractions.Services;

public interface ISharePreviewService
{
    Task<SharePreviewDto?> GetTourAsync(Guid id, CancellationToken ct);
    Task<SharePreviewDto?> GetStayAsync(Guid id, CancellationToken ct);
}
