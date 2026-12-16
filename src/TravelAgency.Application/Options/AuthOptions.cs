namespace TravelAgency.Application.Options;

/// <summary>Секция Auth: ссылка на страницу сброса пароля во фронтенде.</summary>
public class AuthOptions
{
    public const string SectionName = "Auth";

    /// <summary>В письмо уходит {ResetPasswordUrl}?email=...&amp;token=...</summary>
    public string ResetPasswordUrl { get; set; } = "http://localhost:5173/reset-password";
}
