using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Гостевой дом партнёра (12.5). Направление — только в домашней стране.</summary>
public class Guesthouse
{
    public Guid Id { get; set; }
    public Guid PartnerId { get; set; }
    public Guid DestinationId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameTg { get; set; }
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    public string? Address { get; set; }
    /// <summary>Высота самого дома; при отсутствии используется высота направления.</summary>
    public int? AltitudeMeters { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    /// <summary>E.164; показывается клиенту только после оплаты брони (ФТ-13.3).</summary>
    public string? Phone { get; set; }
    public string? ImageUrl { get; set; }
    public bool BreakfastIncluded { get; set; }
    public ModerationStatus ModerationStatus { get; set; } = ModerationStatus.Pending;
    public string? ModerationComment { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }

    public Partner? Partner { get; set; }
    public Destination? Destination { get; set; }
    public ICollection<GuesthouseRoom> Rooms { get; set; } = new List<GuesthouseRoom>();
}

/// <summary>Тип комнаты: Quantity одинаковых комнат на Capacity гостей, цена за комнату за ночь.</summary>
public class GuesthouseRoom
{
    public Guid Id { get; set; }
    public Guid GuesthouseId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameTg { get; set; }
    /// <summary>1–10 мест.</summary>
    public int Capacity { get; set; }
    /// <summary>Сколько таких одинаковых комнат.</summary>
    public int Quantity { get; set; }
    public decimal PricePerNight { get; set; }
    public bool IsActive { get; set; } = true;

    public Guesthouse? Guesthouse { get; set; }
    public ICollection<RoomNight> Nights { get; set; } = new List<RoomNight>();
}

/// <summary>Загрузка комнаты на одну ночь. Строка создаётся при первой брони или блокировке даты.</summary>
public class RoomNight
{
    public Guid Id { get; set; }
    public Guid RoomId { get; set; }
    public DateOnly Date { get; set; }
    public int BookedCount { get; set; }
    public int BlockedCount { get; set; }

    public GuesthouseRoom? Room { get; set; }
}

/// <summary>Бронь гостевого дома (GH-ГГГГ-000123). Цена фиксируется в момент брони; статусы — те же 6, что у Bookings.</summary>
public class GuesthouseBooking
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public Guid ClientId { get; set; }
    public Guid RoomId { get; set; }
    /// <summary>Сотрудник, оформивший бронь (пусто — клиент сам).</summary>
    public Guid? ManagerId { get; set; }
    public DateOnly CheckIn { get; set; }
    public DateOnly CheckOut { get; set; }
    public int Nights { get; set; }
    public int RoomsCount { get; set; }
    public int GuestsCount { get; set; }
    public decimal PricePerNight { get; set; }
    /// <summary>Ручная скидка менеджера до 10% (ФТ-13.4).</summary>
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PrepaymentAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal PenaltyAmount { get; set; }
    public decimal CommissionPercent { get; set; }
    public decimal CommissionAmount { get; set; }
    public decimal PartnerAmount { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.New;
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }
    public string? Comment { get; set; }

    public Client? Client { get; set; }
    public GuesthouseRoom? Room { get; set; }
    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
    public ICollection<BookingStatusHistory> History { get; set; } = new List<BookingStatusHistory>();
}
