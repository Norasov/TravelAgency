using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Б-1: загрузка фото туров, домов, направлений и аватаров.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/uploads")]
public class UploadsController(IPhotoStorage photos) : ApiControllerBase
{
    /// <summary>JPEG, PNG, WebP или HEIC до 10 МБ. Ответ — адреса вариантов 400, 800 и 1600 px в WebP.</summary>
    [Authorize(Policy = Policies.StaffOrApprovedPartner)]
    [HttpPost]
    [Consumes("multipart/form-data")]
    // Запас на заголовки multipart поверх 10 МБ файла.
    [RequestSizeLimit(IPhotoStorage.MaxBytes + 64 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = IPhotoStorage.MaxBytes + 64 * 1024)]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<UploadedPhotoDto>>> Upload(IFormFile file, CancellationToken ct)
    {
        if (file.Length > IPhotoStorage.MaxBytes)
            return Reply(GenericResponse<UploadedPhotoDto>.Fail("Фото больше 10 МБ. Уменьшите его и загрузите снова"));
        await using var stream = file.OpenReadStream();
        var saved = await photos.SaveAsync(stream, ct);
        return Reply(saved is null
            ? GenericResponse<UploadedPhotoDto>.Fail("Загрузите фото в формате JPEG, PNG, WebP или HEIC до 10 МБ")
            : GenericResponse<UploadedPhotoDto>.Created(saved, "Фото загружено"));
    }
}
