namespace TravelAgency.Domain.Entities;

/// <summary>Валюта и курс к сомони (ФТ-14.5). Курс вводит Admin; для TJS всегда 1.</summary>
public class Currency
{
    /// <summary>ISO 4217: активные TJS, USD, EUR; старые коды могут сохраняться для истории.</summary>
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string Symbol { get; set; } = string.Empty;
    /// <summary>Сколько сомони за 1 единицу валюты.</summary>
    public decimal RateToTjs { get; set; }
    public DateTime UpdatedAt { get; set; }
    public Guid? UpdatedBy { get; set; }
}
