namespace TravelAgency.Application.Options;

/// <summary>Правила бронирования (6.1, 12.4, 12.5) — секция Booking.</summary>
public class BookingOptions
{
    public const string SectionName = "Booking";

    /// <summary>«До начала больше 3 дней» — бронь возможна, если дней не меньше этого значения (DECISIONS п. 20).</summary>
    public int MinDaysBeforeStart { get; set; } = 4;
    /// <summary>Внутренний выезд — за 1 день и больше (ФТ-12.4).</summary>
    public int DomesticMinDaysBeforeStart { get; set; } = 1;
    /// <summary>ExpiresAt = CreatedAt + 72 часа (6.1 п.3). Для проверки можно уменьшить.</summary>
    public double ExpirationHours { get; set; } = 72;
    /// <summary>Гостевые дома: ExpiresAt = CreatedAt + 24 часа (ФТ-13.7).</summary>
    public double GuesthouseExpirationHours { get; set; } = 24;
    /// <summary>Паспорт должен действовать минимум N месяцев после EndDate (6.1 п.6).</summary>
    public int PassportValidMonthsAfterEnd { get; set; } = 6;
    /// <summary>Оплата ≥ этого процента переводит бронь в Confirmed (ФТ-7.3).</summary>
    public decimal ConfirmPaidPercent { get; set; } = 30m;
    /// <summary>Отчёт «Должники» и напоминания: до выезда меньше N дней, оплата не 100% (ФТ-8.5).</summary>
    public int DebtorDaysBeforeStart { get; set; } = 14;
    /// <summary>ФТ-12.5: за сколько дней до выезда проверяется минимальная группа.</summary>
    public int MinGroupCheckDays { get; set; } = 2;
}
