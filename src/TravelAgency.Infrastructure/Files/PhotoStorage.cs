using ImageMagick;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;

namespace TravelAgency.Infrastructure.Files;

public class UploadOptions
{
    public const string SectionName = "Uploads";
    /// <summary>Папка с фото; в Docker — volume. Относительный путь — от рабочей папки (при dotnet run — папка проекта WebApi).</summary>
    public string Path { get; set; } = "uploads";
    /// <summary>Адрес, по которому папка раздаётся.</summary>
    public const string RequestPath = "/uploads";
}

/// <summary>
/// Б-1: формат определяется по первым байтам файла, а не по имени и Content-Type; ImageMagick читает только
/// четыре разрешённых формата. Метаданные (EXIF, GPS) удаляются, имена файлов — новые Guid.
/// </summary>
public class PhotoStorage(IOptions<UploadOptions> options, ILogger<PhotoStorage> logger) : IPhotoStorage
{
    /// <summary>Защита от «бомб» распаковки: больше 50 Мп и 12 000 px по стороне не читаем.</summary>
    private const uint MaxSide = 12_000;
    private const ulong MaxPixels = 50_000_000;

    public string Folder { get; } = System.IO.Path.GetFullPath(options.Value.Path);

    public async Task<UploadedPhotoDto?> SaveAsync(Stream content, CancellationToken ct)
    {
        using var buffer = new MemoryStream();
        await content.CopyToAsync(buffer, ct);
        if (buffer.Length is 0 or > IPhotoStorage.MaxBytes) return null;
        var bytes = buffer.ToArray();
        if (Detect(bytes) is not { } format) return null;

        MagickImage image;
        try
        {
            var info = new MagickImageInfo(bytes, new MagickReadSettings { Format = format });
            if (info.Width == 0 || info.Height == 0 || info.Width > MaxSide || info.Height > MaxSide ||
                (ulong)info.Width * info.Height > MaxPixels) return null;
            image = new MagickImage(bytes, new MagickReadSettings { Format = format });
        }
        catch (MagickException e)
        {
            logger.LogInformation("Фото не прочитано: {Format}, {Error}", format, e.GetType().Name);
            return null;
        }

        using (image)
        {
            image.AutoOrient();
            image.Strip();
            Directory.CreateDirectory(Folder);
            var id = Guid.NewGuid().ToString("N");
            var variants = new Dictionary<int, string>();
            foreach (var width in IPhotoStorage.Widths)
            {
                ct.ThrowIfCancellationRequested();
                using var variant = image.Clone();
                // '>' — только уменьшать: узкое фото остаётся своего размера.
                variant.Resize(new MagickGeometry($"{width}x{width * 4}>"));
                variant.Quality = 80;
                var name = $"{id}-{width}.webp";
                await variant.WriteAsync(System.IO.Path.Combine(Folder, name), MagickFormat.WebP, ct);
                variants[width] = $"{UploadOptions.RequestPath}/{name}";
            }
            return new UploadedPhotoDto(variants[IPhotoStorage.Widths[^1]], variants);
        }
    }

    /// <summary>JPEG, PNG, WebP, HEIC/HEIF по сигнатуре; иначе null.</summary>
    public static MagickFormat? Detect(ReadOnlySpan<byte> b)
    {
        if (b.Length < 12) return null;
        if (b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return MagickFormat.Jpeg;
        if (b[..8].SequenceEqual((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return MagickFormat.Png;
        if (b[..4].SequenceEqual("RIFF"u8) && b[8..12].SequenceEqual("WEBP"u8)) return MagickFormat.WebP;
        if (b[4..8].SequenceEqual("ftyp"u8))
        {
            var brand = System.Text.Encoding.ASCII.GetString(b[8..12]);
            if (brand is "heic" or "heix" or "hevc" or "hevx" or "heim" or "heis" or "mif1" or "msf1") return MagickFormat.Heic;
        }
        return null;
    }
}
