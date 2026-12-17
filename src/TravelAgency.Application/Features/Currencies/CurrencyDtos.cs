using System.ComponentModel.DataAnnotations;

namespace TravelAgency.Application.Features.Currencies;

/// <summary>Валюта и курс к сомони (ФТ-14.5).</summary>
public class CurrencyDto
{
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Symbol { get; set; } = string.Empty;
    /// <summary>Сколько сомони за 1 единицу валюты.</summary>
    public decimal RateToTjs { get; set; }
    public DateTime UpdatedAt { get; set; }
    /// <summary>Курс старше Currency:MaxRateAgeHours — пора обновить.</summary>
    public bool IsStale { get; set; }
}

/// <summary>Новый курс к сомони (Admin).</summary>
public class UpdateRateDto
{
    [Range(typeof(decimal), "0.000001", "1000000", ParseLimitsInInvariantCulture = true, ErrorMessage = "Курс — больше 0")]
    public decimal RateToTjs { get; set; }
}

/// <summary>Ориентировочная цена в другой валюте, округлённая до целого (ФТ-14.5). Платить можно только в сомони.</summary>
public class ApproxPriceDto
{
    public string Currency { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    /// <summary>С пометкой «≈», например «≈ 139 USD».</summary>
    public string Text { get; set; } = string.Empty;
    /// <summary>Валюта показа клиента (DisplayCurrency или по языку) — первая в списке.</summary>
    public bool Preferred { get; set; }
}
