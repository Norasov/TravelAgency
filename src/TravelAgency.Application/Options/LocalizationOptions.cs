namespace TravelAgency.Application.Options;

/// <summary>Настройки страны, валюты и языков (секция Localization, раздел 12.7). В коде не зашиваются.</summary>
public class LocalizationOptions
{
    public const string SectionName = "Localization";

    /// <summary>Часовой пояс расписаний и «сегодняшней даты» (Asia/Dushanbe, UTC+5).</summary>
    public string TimeZone { get; set; } = "Asia/Dushanbe";

    /// <summary>Регион номера без кода страны (TJ → +992), ФТ-14.8.</summary>
    public string DefaultPhoneRegion { get; set; } = "TJ";

    /// <summary>Домашняя страна (название в Countries): тур или гостевой дом в ней — внутренний (12.1).</summary>
    public string HomeCountry { get; set; } = "Таджикистан";
}
