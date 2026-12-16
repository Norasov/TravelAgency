namespace TravelAgency.Infrastructure.Options;

/// <summary>Секция Jwt. Ключ — только из user-secrets или переменной Jwt__Key (.env), не короче 32 символов.</summary>
public class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "TravelAgency";
    public string Audience { get; set; } = "TravelAgency.Client";
    public string Key { get; set; } = string.Empty;
    public int ExpirationHours { get; set; } = 8;
}
