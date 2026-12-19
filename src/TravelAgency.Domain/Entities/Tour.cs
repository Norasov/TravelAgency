using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Тур — описание поездки: направление, отель, длительность, базовая цена.</summary>
public class Tour
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? TitleEn { get; set; }
    public string? TitleTg { get; set; }
    public Guid DestinationId { get; set; }
    /// <summary>Отель; у тура выходного дня может не быть (12.3).</summary>
    public Guid? HotelId { get; set; }
    /// <summary>Пусто — собственный тур агентства.</summary>
    public Guid? PartnerId { get; set; }
    public TourType TourType { get; set; }
    public int Nights { get; set; }
    /// <summary>Цена за 1 взрослого: перелёт + номер Standard, без питания.</summary>
    public decimal BasePrice { get; set; }
    /// <summary>Валюта BasePrice (ФТ-14.6): TJS или валюта туроператора. Ссылка на Currencies.Code.</summary>
    public string BasePriceCurrency { get; set; } = "TJS";
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    public string? Included { get; set; }
    public string? IncludedEn { get; set; }
    public string? IncludedTg { get; set; }
    public string? ImageUrl { get; set; }
    /// <summary>Место сбора — приходит клиенту в письме после оплаты (ФТ-12.7).</summary>
    public string? MeetingPoint { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    /// <summary>Минимальная группа (ФТ-12.5); 0 — без ограничения.</summary>
    public int MinParticipants { get; set; }
    /// <summary>Языки гида: коды через запятую (ru,en,tg) — DECISIONS п. 16.</summary>
    public string? GuideLanguages { get; set; }
    public ModerationStatus ModerationStatus { get; set; } = ModerationStatus.Approved;
    /// <summary>Причина отклонения модерации.</summary>
    public string? ModerationComment { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public Destination? Destination { get; set; }
    public Hotel? Hotel { get; set; }
    public Partner? Partner { get; set; }
    public Currency? Currency { get; set; }
    public ICollection<TourDeparture> Departures { get; set; } = new List<TourDeparture>();
}
