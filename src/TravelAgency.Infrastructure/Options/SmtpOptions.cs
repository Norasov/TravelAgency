namespace TravelAgency.Infrastructure.Options;

/// <summary>Секция Smtp (ФТ-10.3). Пароль — только в user-secrets или переменной Smtp__Password.</summary>
public class SmtpOptions
{
    public const string SectionName = "Smtp";

    public string Host { get; set; } = "localhost";
    public int Port { get; set; } = 587;
    /// <summary>None, StartTls, SslOnConnect или Auto.</summary>
    public string Security { get; set; } = "StartTls";
    public string? UserName { get; set; }
    public string? Password { get; set; }
    public string FromEmail { get; set; } = "noreply@travelagency.tj";
    public string FromName { get; set; } = "TravelAgency";
}
