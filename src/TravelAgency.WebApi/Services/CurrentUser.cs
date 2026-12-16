using System.Security.Claims;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Services;

/// <summary>Данные текущего пользователя из claims JWT-токена.</summary>
public class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public Guid? UserId =>
        Guid.TryParse(Principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;

    public bool IsInRole(string role) => Principal?.IsInRole(role) == true;

    public bool IsStaff => IsInRole(Roles.Admin) || IsInRole(Roles.Manager);

    public Guid? ClientId =>
        IsInRole(Roles.Client) && Guid.TryParse(Principal?.FindFirstValue(AppClaims.ClientId), out var id) ? id : null;

    public Guid? PartnerId =>
        IsInRole(Roles.Partner) && Guid.TryParse(Principal?.FindFirstValue(AppClaims.PartnerId), out var id) ? id : null;

    public bool IsApprovedPartner =>
        PartnerId is not null && Principal?.FindFirstValue(AppClaims.PartnerStatus) == nameof(Domain.Enums.PartnerStatus.Approved);
}
