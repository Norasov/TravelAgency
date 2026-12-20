using ImageMagick;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Common;
using TravelAgency.Infrastructure.Files;

namespace TravelAgency.Tests.Uploads;

/// <summary>Б-1: загрузка фото — формат по сигнатуре, варианты WebP, без метаданных.</summary>
public sealed class PhotoStorageTests : IDisposable
{
    private readonly string _folder = Path.Combine(Path.GetTempPath(), "ta-uploads-" + Guid.NewGuid().ToString("N"));
    private PhotoStorage Storage => new(Options.Create(new UploadOptions { Path = _folder }), NullLogger<PhotoStorage>.Instance);

    public void Dispose()
    {
        if (Directory.Exists(_folder)) Directory.Delete(_folder, true);
    }

    private static byte[] Jpeg(uint width, uint height)
    {
        using var image = new MagickImage(MagickColors.SkyBlue, width, height);
        var exif = new ExifProfile();
        exif.SetValue(ExifTag.Make, "Phone");
        image.SetProfile(exif);
        return image.ToByteArray(MagickFormat.Jpeg);
    }

    [Fact]
    public async Task Large_jpeg_becomes_three_webp_variants_without_exif()
    {
        var saved = await Storage.SaveAsync(new MemoryStream(Jpeg(2400, 1200)), default);

        Assert.NotNull(saved);
        Assert.Equal([400, 800, 1600], saved.Variants.Keys.Order());
        Assert.Equal(saved.Variants[1600], saved.Url);
        Assert.True(PhotoUrlAttribute.IsPhotoUrl(saved.Url));
        foreach (var (width, url) in saved.Variants)
        {
            using var file = new MagickImage(Path.Combine(_folder, Path.GetFileName(url)));
            Assert.Equal(MagickFormat.WebP, file.Format);
            Assert.Equal((uint)width, file.Width);
            Assert.Equal((uint)width / 2, file.Height);
            Assert.Null(file.GetExifProfile());
        }
    }

    [Fact]
    public async Task Small_photo_is_not_upscaled()
    {
        var saved = await Storage.SaveAsync(new MemoryStream(Jpeg(300, 200)), default);

        using var file = new MagickImage(Path.Combine(_folder, Path.GetFileName(saved!.Url)));
        Assert.Equal(300u, file.Width);
    }

    [Theory]
    [InlineData("<svg xmlns=\"http://www.w3.org/2000/svg\"/>")]
    [InlineData("%PDF-1.7 not an image at all")]
    [InlineData("GIF89a.................")]
    public async Task Other_formats_are_rejected(string content)
    {
        Assert.Null(await Storage.SaveAsync(new MemoryStream(System.Text.Encoding.ASCII.GetBytes(content)), default));
        Assert.False(Directory.Exists(_folder) && Directory.EnumerateFiles(_folder).Any());
    }

    [Fact]
    public async Task Broken_jpeg_is_rejected()
    {
        var bytes = Jpeg(800, 600)[..40];
        Assert.Null(await Storage.SaveAsync(new MemoryStream(bytes), default));
    }

    [Fact]
    public void Signature_detects_allowed_formats()
    {
        Assert.Equal(MagickFormat.Png, PhotoStorage.Detect(new MagickImage(MagickColors.Red, 2, 2).ToByteArray(MagickFormat.Png)));
        Assert.Equal(MagickFormat.WebP, PhotoStorage.Detect(new MagickImage(MagickColors.Red, 2, 2).ToByteArray(MagickFormat.WebP)));
        Assert.Equal(MagickFormat.Heic, PhotoStorage.Detect([0, 0, 0, 0x18, .. "ftypheic"u8, 0, 0, 0, 0]));
        // Фото с iPhone: сборка Magick.NET должна уметь читать HEIC и писать WebP.
        Assert.True(MagickFormatInfo.Create(MagickFormat.Heic)?.SupportsReading);
        Assert.True(MagickFormatInfo.Create(MagickFormat.WebP)?.SupportsWriting);
    }

    [Theory]
    [InlineData("https://example.com/a.jpg", true)]
    [InlineData("/uploads/0123456789abcdef0123456789abcdef-1600.webp", true)]
    [InlineData("/uploads/../secret.webp", false)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("/etc/passwd", false)]
    public void Photo_url_accepts_https_and_own_uploads_only(string url, bool valid) =>
        Assert.Equal(valid, new PhotoUrlAttribute().IsValid(url));
}

/// <summary>Б-2: список фото галереи проверяется поштучно.</summary>
public class GalleryValidationTests
{
    [Fact]
    public void Gallery_list_accepts_only_photo_urls()
    {
        var attribute = new PhotoUrlAttribute();
        Assert.True(attribute.IsValid(new List<string> { "https://example.com/a.jpg", "/uploads/0123456789abcdef0123456789abcdef-1600.webp" }));
        Assert.False(attribute.IsValid(new List<string> { "https://example.com/a.jpg", "file:///etc/passwd" }));
        Assert.False(attribute.IsValid(new List<string> { "https://example.com/" + new string('a', 500) }));
        Assert.True(attribute.IsValid(null));
    }
}
