using System.Linq.Expressions;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Tours;

/// <summary>Общие условия для туров: видимость в каталоге (ФТ-11.4, ФТ-11.6) и «внутренний тур» (12.1).</summary>
public static class TourRules
{
    /// <summary>Тур виден всем: активен, одобрен модерацией, партнёр (если есть) не заблокирован и одобрен.</summary>
    public static readonly Expression<Func<Tour, bool>> PubliclyVisible = t =>
        t.IsActive && t.ModerationStatus == ModerationStatus.Approved &&
        (t.PartnerId == null || t.Partner!.Status == PartnerStatus.Approved);

    /// <summary>Направление тура в домашней стране (Localization:HomeCountry).</summary>
    public static Expression<Func<Tour, bool>> Domestic(string homeCountry) => t => t.Destination!.Country!.Name == homeCountry;

    /// <summary>Ближайшие выходные (DECISIONS п. 24): если сегодня Пт–Вс — текущие, иначе следующие.</summary>
    public static (DateOnly From, DateOnly To) NextWeekend(DateOnly today)
    {
        var offset = today.DayOfWeek switch
        {
            DayOfWeek.Friday or DayOfWeek.Saturday or DayOfWeek.Sunday => 0,
            _ => ((int)DayOfWeek.Friday - (int)today.DayOfWeek + 7) % 7
        };
        var from = today.AddDays(offset);
        var sunday = today.DayOfWeek == DayOfWeek.Sunday ? today : from.AddDays(((int)DayOfWeek.Sunday - (int)from.DayOfWeek + 7) % 7);
        return (from, sunday);
    }
}
