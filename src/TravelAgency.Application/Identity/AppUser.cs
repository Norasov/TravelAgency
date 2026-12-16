using Microsoft.AspNetCore.Identity;

namespace TravelAgency.Application.Identity;

/// <summary>
/// Пользователь ASP.NET Core Identity. Лежит в Application (пакет Identity.Stores без EF),
/// чтобы Domain оставался без внешних пакетов, а отчёты могли обращаться к пользователям
/// через IAppDbContext (см. docs/DECISIONS.md, п. 14).
/// </summary>
public class AppUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
}
