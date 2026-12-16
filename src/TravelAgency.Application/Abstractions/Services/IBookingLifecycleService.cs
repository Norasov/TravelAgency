namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Работа фоновых задач (6.3). Каждый метод возвращает число обработанных записей.</summary>
public interface IBookingLifecycleService
{
    /// <summary>New с истёкшим ExpiresAt → Expired, места возвращаются.</summary>
    Task<int> ExpireOverdueAsync(CancellationToken ct);
    /// <summary>Paid с прошедшей EndDate → Completed.</summary>
    Task<int> CompleteFinishedAsync(CancellationToken ct);
    /// <summary>Open за N дней до начала → Closed; после EndDate → Completed.</summary>
    Task<(int Closed, int Completed)> UpdateDepartureStatusesAsync(CancellationToken ct);
    /// <summary>Письма должникам: до выезда меньше 14 дней, оплата не 100%.</summary>
    Task<int> SendDebtorRemindersAsync(CancellationToken ct);
}
