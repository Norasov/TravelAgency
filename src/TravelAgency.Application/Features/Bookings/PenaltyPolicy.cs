using TravelAgency.Application.Common;
using TravelAgency.Application.Options;

namespace TravelAgency.Application.Features.Bookings;

public enum PenaltyKind
{
    Foreign,
    Domestic,
    Guesthouse
}

public record PenaltyResult(decimal Percent, decimal Penalty, decimal Refund);

/// <summary>Штраф при отмене: процент от TotalAmount по числу дней до начала; возврат = max(Оплачено − штраф, 0).</summary>
public class PenaltyPolicy(PenaltyOptions options)
{
    public decimal PercentFor(PenaltyKind kind, int daysBeforeStart)
    {
        var table = kind switch
        {
            PenaltyKind.Domestic => options.Domestic,
            PenaltyKind.Guesthouse => options.Guesthouse,
            _ => options.Foreign
        };
        var rule = table.Rules.OrderByDescending(r => r.MinDays).FirstOrDefault(r => daysBeforeStart >= r.MinDays);
        return rule?.Percent ?? table.OtherwisePercent;
    }

    /// <param name="noPenalty">Бронь в статусе New или отмена агентством/партнёром — штраф 0%, возврат всего оплаченного.</param>
    public PenaltyResult Calculate(PenaltyKind kind, int daysBeforeStart, decimal total, decimal paid, bool noPenalty)
    {
        var percent = noPenalty ? 0m : PercentFor(kind, daysBeforeStart);
        var penalty = Money.Percent(total, percent);
        return new PenaltyResult(percent, penalty, Math.Max(paid - penalty, 0m));
    }
}
