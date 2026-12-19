using TravelAgency.Application.Common;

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

    /// <summary>Основная валюта: в ней считаются цены, брони, оплаты, штрафы, комиссия и отчёты (ФТ-14.4).</summary>
    public string BaseCurrency { get; set; } = "TJS";

    /// <summary>Валюты ориентировочных цен рядом с ценой в сомони (ФТ-14.5).</summary>
    public string[] DisplayCurrencies { get; set; } = [];

    /// <summary>Пустой массив по умолчанию: биндер дописывает элементы из конфигурации к массиву, а не заменяет его.</summary>
    public IReadOnlyList<string> EffectiveDisplayCurrencies =>
        (DisplayCurrencies.Length > 0 ? DisplayCurrencies : ["USD", "EUR"])
        .Where(CurrencyPolicy.IsApproximate).Distinct().ToArray();

    /// <summary>Языки ответа API; первый — по умолчанию (ФТ-14.1).</summary>
    public string[] SupportedLanguages { get; set; } = [];

    public IReadOnlyList<string> EffectiveLanguages => SupportedLanguages.Length > 0 ? SupportedLanguages : ["ru", "tg", "en"];
}

/// <summary>Курсы валют (секция Currency, ФТ-14.6).</summary>
public class CurrencyOptions
{
    public const string SectionName = "Currency";

    /// <summary>Курс старше этого — Warning в лог и письмо Admin; расчёт всё равно идёт по последнему курсу.</summary>
    public int MaxRateAgeHours { get; set; } = 48;
}
