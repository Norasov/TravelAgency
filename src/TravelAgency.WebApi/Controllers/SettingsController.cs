using Asp.Versioning;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Common.Responses;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Публичные контакты агентства. Пустые поля не подменяются вымышленными данными.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/settings")]
public class SettingsController(IConfiguration configuration) : ApiControllerBase
{
    [HttpGet("public")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult<GenericResponse<PublicSettingsDto>> GetPublic() =>
        Reply(GenericResponse<PublicSettingsDto>.Ok(new PublicSettingsDto(
            configuration["PublicSettings:Phone"],
            configuration["PublicSettings:WhatsApp"],
            configuration["PublicSettings:Telegram"],
            configuration["PublicSettings:Email"],
            configuration["PublicSettings:Address"],
            configuration["PublicSettings:WorkingHours"])));
}

public sealed record PublicSettingsDto(
    string? Phone,
    string? WhatsApp,
    string? Telegram,
    string? Email,
    string? Address,
    string? WorkingHours);
