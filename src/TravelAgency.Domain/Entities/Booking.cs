using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Бронь тура. Все суммы фиксируются в момент оформления.</summary>
public class Booking
{
    public Guid Id { get; set; }
    /// <summary>Номер для людей: TA-ГГГГ-000123.</summary>
    public string Number { get; set; } = string.Empty;
    public Guid ClientId { get; set; }
    public Guid TourDepartureId { get; set; }
    /// <summary>Кто оформил. Пусто, если бронь создал сам клиент.</summary>
    public Guid? ManagerId { get; set; }
    /// <summary>Тип номера; пусто, если у тура нет отеля (ФТ-12.3).</summary>
    public Guid? RoomTypeId { get; set; }
    /// <summary>Питание; пусто — без питания (12.3).</summary>
    public Guid? MealPlanId { get; set; }
    public int AdultsCount { get; set; }
    public int ChildrenCount { get; set; }
    public int InfantsCount { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.New;

    public decimal BaseAmount { get; set; }
    public decimal MealAmount { get; set; }
    public decimal ServicesAmount { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PrepaymentAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal PenaltyAmount { get; set; }
    /// <summary>Процент комиссии агентства на момент брони (DECISIONS п. 9): 100% для тура агентства.</summary>
    public decimal CommissionPercent { get; set; } = 100m;
    /// <summary>Доля агентства: round(Total × %) или round(Penalty × %) после отмены.</summary>
    public decimal CommissionAmount { get; set; }
    /// <summary>Доля партнёра: Total − Commission (Penalty − Commission после отмены).</summary>
    public decimal PartnerAmount { get; set; }
    /// <summary>BasePrice тура в его валюте на момент брони (ФТ-14.6).</summary>
    public decimal BasePriceOriginal { get; set; }
    public string BasePriceCurrency { get; set; } = "TJS";
    /// <summary>Курс BasePriceCurrency к сомони на момент брони; для TJS — 1. Все суммы брони — в сомони.</summary>
    public decimal ExchangeRate { get; set; } = 1m;

    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }
    public string? Comment { get; set; }

    public Client? Client { get; set; }
    public TourDeparture? TourDeparture { get; set; }
    public RoomType? RoomType { get; set; }
    public MealPlan? MealPlan { get; set; }
    public ICollection<BookingTourist> Tourists { get; set; } = new List<BookingTourist>();
    public ICollection<BookingExtra> Services { get; set; } = new List<BookingExtra>();
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
    public ICollection<BookingStatusHistory> StatusHistory { get; set; } = new List<BookingStatusHistory>();

    /// <summary>Места, которые занимает бронь (младенцы место не занимают).</summary>
    public int SeatsCount => AdultsCount + ChildrenCount;
}
