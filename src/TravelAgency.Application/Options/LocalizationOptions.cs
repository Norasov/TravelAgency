namespace TravelAgency.Application.Options;

/// <summary>Настройки страны, валюты и языков (секция Localization, раздел 12.7).</summary>
public class LocalizationOptions
{
    public const string SectionName = "Localization";

    /// <summary>Часовой пояс расписаний и «сегодняшней даты» (Asia/Dushanbe, UTC+5).</summary>
    public string TimeZone { get; set; } = "Asia/Dushanbe";
}
