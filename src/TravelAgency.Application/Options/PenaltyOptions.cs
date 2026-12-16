namespace TravelAgency.Application.Options;

/// <summary>Строка таблицы штрафов: если до начала не меньше MinDays дней — штраф Percent.</summary>
public class PenaltyRule
{
    public int MinDays { get; set; }
    public decimal Percent { get; set; }
}

public class PenaltyTable
{
    /// <summary>Правила по убыванию MinDays; первое подходящее применяется.</summary>
    public List<PenaltyRule> Rules { get; set; } = [];
    /// <summary>Штраф, если ни одно правило не подошло (меньше минимального порога).</summary>
    public decimal OtherwisePercent { get; set; } = 100m;
}

/// <summary>Таблицы штрафов при отмене (6.2, ФТ-12.6, ФТ-13.8) — секция Penalties.</summary>
public class PenaltyOptions
{
    public const string SectionName = "Penalties";

    public PenaltyTable Foreign { get; set; } = new()
    {
        Rules = [new() { MinDays = 30, Percent = 0 }, new() { MinDays = 15, Percent = 25 }, new() { MinDays = 7, Percent = 50 }]
    };

    public PenaltyTable Domestic { get; set; } = new()
    {
        Rules = [new() { MinDays = 3, Percent = 0 }, new() { MinDays = 1, Percent = 50 }]
    };

    public PenaltyTable Guesthouse { get; set; } = new()
    {
        Rules = [new() { MinDays = 7, Percent = 0 }, new() { MinDays = 2, Percent = 30 }]
    };
}
