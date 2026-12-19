using Microsoft.EntityFrameworkCore;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Features.Share;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Application.Services.Guesthouses;

namespace TravelAgency.Application.Services;

/// <summary>Превью доступны только для опубликованных объектов, даже если запрос прислал токен сотрудника.</summary>
public class SharePreviewService(IAppDbContext db, ITourService tours, IGuesthouseService stays) : ISharePreviewService
{
    public async Task<SharePreviewDto?> GetTourAsync(Guid id, CancellationToken ct)
    {
        if (!await db.Tours.AsNoTracking().Where(TourRules.PubliclyVisible).AnyAsync(t => t.Id == id, ct)) return null;
        var result = (await tours.GetByIdAsync(id, ct)).Data;
        return result is null ? null : new SharePreviewDto(result.Title, result.Description, result.ImageUrl, result.PriceFrom);
    }

    public async Task<SharePreviewDto?> GetStayAsync(Guid id, CancellationToken ct)
    {
        if (!await db.Guesthouses.AsNoTracking().Where(GuesthouseRules.PubliclyVisible).AnyAsync(g => g.Id == id, ct)) return null;
        var result = (await stays.GetByIdAsync(id, null, null, ct)).Data;
        return result is null ? null : new SharePreviewDto(result.Name, result.Description, result.ImageUrl, result.PriceFrom);
    }
}
