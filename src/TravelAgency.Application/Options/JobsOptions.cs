namespace TravelAgency.Application.Options;

/// <summary>Расписания фоновых задач (6.3). Cron — в часовом поясе Localization:TimeZone (UTC+5).</summary>
public class JobsOptions
{
    public const string SectionName = "Jobs";

    /// <summary>BookingExpirationService: интервал проверки, минуты.</summary>
    public double BookingExpirationIntervalMinutes { get; set; } = 5;
    public string BookingCompletionCron { get; set; } = "0 0 2 * * ?";
    public string DepartureStatusCron { get; set; } = "0 10 2 * * ?";
    public string DebtorReminderCron { get; set; } = "0 0 9 * * ?";

    /// <summary>Выплаты партнёрам за прошлый месяц: 1-го числа в 03:00 (12.6).</summary>
    public string PartnerPayoutCron { get; set; } = "0 0 3 1 * ?";
}
