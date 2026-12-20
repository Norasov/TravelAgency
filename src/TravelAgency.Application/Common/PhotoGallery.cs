using Microsoft.EntityFrameworkCore;
using TravelAgency.Application.Abstractions;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Common;

/// <summary>Б-2: галерея фото владельца (тур, дом). Первое фото — главное, его же хранит ImageUrl для карточек.</summary>
public static class PhotoGallery
{
    public const int MaxPhotos = 12;

    /// <summary>Фото по порядку; у старых записей без галереи — одно ImageUrl.</summary>
    public static async Task<List<string>> LoadAsync(IAppDbContext db, PhotoOwnerType type, Guid ownerId, string? imageUrl, CancellationToken ct)
    {
        var urls = await db.Photos.AsNoTracking()
            .Where(p => p.OwnerType == type && p.OwnerId == ownerId)
            .OrderBy(p => p.SortOrder)
            .Select(p => p.Url)
            .ToListAsync(ct);
        return urls.Count > 0 || string.IsNullOrWhiteSpace(imageUrl) ? urls : [imageUrl];
    }

    /// <summary>Заменяет галерею (сохранение — у вызывающего). Возвращает главное фото или null.</summary>
    public static async Task<string?> ReplaceAsync(IAppDbContext db, PhotoOwnerType type, Guid ownerId, IEnumerable<string> urls, CancellationToken ct)
    {
        var list = urls.Select(u => u.Trim()).Where(u => u.Length > 0).Distinct().ToList();
        await RemoveAllAsync(db, type, ownerId, ct);
        db.Photos.AddRange(list.Select((url, i) => new Photo { Id = Guid.NewGuid(), OwnerType = type, OwnerId = ownerId, Url = url, SortOrder = i }));
        return list.FirstOrDefault();
    }

    public static async Task RemoveAllAsync(IAppDbContext db, PhotoOwnerType type, Guid ownerId, CancellationToken ct) =>
        db.Photos.RemoveRange(await db.Photos.Where(p => p.OwnerType == type && p.OwnerId == ownerId).ToListAsync(ct));
}
