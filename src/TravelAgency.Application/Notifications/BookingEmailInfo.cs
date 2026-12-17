namespace TravelAgency.Application.Notifications;

/// <summary>Данные брони для письма клиенту.</summary>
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
    string ObjectKind = "тур");
