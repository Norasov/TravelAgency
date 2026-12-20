namespace TravelAgency.Application.Abstractions;

/// <summary>Б-1: сохранённое фото. Url — самый крупный вариант; остальные — те же имена с -400 и -800.</summary>
public sealed record UploadedPhotoDto(string Url, IReadOnlyDictionary<int, string> Variants);

/// <summary>Б-1: проверка, уменьшение и хранение загруженных фото.</summary>
public interface IPhotoStorage
{
    /// <summary>Ширины вариантов в WebP.</summary>
    static readonly int[] Widths = [400, 800, 1600];
    const long MaxBytes = 10 * 1024 * 1024;

    /// <summary>null — файл не JPEG, PNG, WebP или HEIC либо не читается как изображение.</summary>
    Task<UploadedPhotoDto?> SaveAsync(Stream content, CancellationToken ct);
}
