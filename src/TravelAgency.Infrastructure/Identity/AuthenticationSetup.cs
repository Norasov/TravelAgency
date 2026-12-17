using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using TravelAgency.Application.Identity;
using TravelAgency.Domain.Enums;
using TravelAgency.Infrastructure.Options;
using TravelAgency.Infrastructure.Persistence;

namespace TravelAgency.Infrastructure.Identity;

public static class AuthenticationSetup
{
    /// <summary>
    /// JWT Bearer: ValidateIssuer, ValidateAudience, ValidateLifetime, ValidateIssuerSigningKey — true, ClockSkew = 0 (9.1).
    /// Политика ActiveStaffOnly: claim IsActive = true + роль Admin или Manager (ФТ-1.9).
    /// </summary>
    public static IServiceCollection AddJwtAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
        if (EF.IsDesignTime && string.IsNullOrWhiteSpace(jwt.Key))
        {
            // dotnet ef строит приложение без секретов: ключ нужен только для запуска API.
            jwt.Key = new string('x', 32);
        }
        if (string.IsNullOrWhiteSpace(jwt.Key) || jwt.Key.Length < 32)
        {
            throw new InvalidOperationException(
                "Jwt:Key не задан или короче 32 символов. Задайте его в user-secrets (dotnet user-secrets set \"Jwt:Key\" ...) " +
                "или переменной окружения Jwt__Key (JWT_KEY в .env)");
        }

        services
            .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwt.Issuer,
                    ValidAudience = jwt.Audience,
                    IssuerSigningKey = JwtTokenService.SigningKey(jwt.Key),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    ClockSkew = TimeSpan.Zero,
                    NameClaimType = ClaimTypes.Name,
                    RoleClaimType = ClaimTypes.Role
                };
                options.Events = new JwtBearerEvents
                {
                    // Заблокированный пользователь или сменённый SecurityStamp (блокировка, сброс пароля) — токен не принимается.
                    OnTokenValidated = async context =>
                    {
                        var principal = context.Principal;
                        if (!Guid.TryParse(principal?.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
                        {
                            context.Fail("Нет идентификатора пользователя");
                            return;
                        }
                        var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                        var state = await db.Users.AsNoTracking()
                            .Where(u => u.Id == userId)
                            .Select(u => new { u.IsActive, u.SecurityStamp })
                            .FirstOrDefaultAsync(context.HttpContext.RequestAborted);
                        if (state is null || !state.IsActive ||
                            state.SecurityStamp != principal!.FindFirstValue(JwtTokenService.SecurityStampClaim))
                        {
                            context.Fail("Пользователь заблокирован или токен отозван");
                        }
                    }
                };
            });

        services.AddAuthorizationBuilder()
            .AddPolicy(Policies.ActiveStaffOnly, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(Roles.Admin, Roles.Manager)
                .RequireClaim(AppClaims.IsActive, "true"))
            // ФТ-11.7: второй пример claims-based авторизации — роль Partner + claim PartnerStatus = Approved.
            .AddPolicy(Policies.ApprovedPartnerOnly, policy => policy
                .RequireAuthenticatedUser()
                .RequireRole(Roles.Partner)
                .RequireClaim(AppClaims.IsActive, "true")
                .RequireClaim(AppClaims.PartnerStatus, nameof(PartnerStatus.Approved)))
            // Туры и выезды (12.8, роль «M, P»): активный сотрудник или одобренный партнёр.
            .AddPolicy(Policies.StaffOrApprovedPartner, policy => policy
                .RequireAuthenticatedUser()
                .RequireClaim(AppClaims.IsActive, "true")
                .RequireAssertion(context =>
                    context.User.IsInRole(Roles.Admin) || context.User.IsInRole(Roles.Manager) ||
                    (context.User.IsInRole(Roles.Partner) &&
                     context.User.HasClaim(AppClaims.PartnerStatus, nameof(PartnerStatus.Approved)))));

        return services;
    }
}
