namespace TravelAgency.Infrastructure.Options;

/// <summary>Первый администратор и демо-пользователи (секция Seed). Пароль администратора — только из .env / user-secrets.</summary>
public class SeedOptions
{
    public const string SectionName = "Seed";

    public bool DemoData { get; set; } = true;
    public string AdminEmail { get; set; } = "admin@travelagency.tj";
    public string AdminPassword { get; set; } = string.Empty;
    /// <summary>Пароль демо-пользователей Manager/Client/Partner (тестовые логины из README).</summary>
    public string DemoPassword { get; set; } = string.Empty;
}
