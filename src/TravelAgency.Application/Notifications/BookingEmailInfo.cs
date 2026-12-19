namespace TravelAgency.Application.Notifications;

/// <summary>
/// Данные брони для письма клиенту. Language — язык аккаунта клиента: ru, tg или en;
/// TourTitle — уже на этом языке.
/// </summary>
public record BookingEmailInfo(
    string? Email,
    string ClientName,
    string Number,
    string TourTitle,
    DateOnly StartDate,
    DateOnly EndDate,
    decimal Total,
    decimal Paid,
    decimal Prepayment,
    DateTime ExpiresAt,
    bool IsGuesthouse = false,
    string Language = "ru")
{
    public bool IsEnglish => Language == Common.AppLanguage.English;
    public bool IsTajik => Language == Common.AppLanguage.Tajik;
}
