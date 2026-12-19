using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Features.Pricing;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Bookings;

/// <summary>
/// Оформление брони (ФТ-5.1). Цен и сумм в DTO нет (ФТ-6.4). ClientId: для менеджера — обязателен,
/// для клиента — игнорируется и берётся из токена (ФТ-9.2).
/// </summary>
public class CreateBookingDto
{
    public Guid? ClientId { get; set; }
    [Required] public Guid DepartureId { get; set; }
    public Guid? RoomTypeId { get; set; }
    public Guid? MealPlanId { get; set; }
    [Range(1, 50, ErrorMessage = "Взрослых — от 1 до 50")] public int Adults { get; set; } = 1;
    [Range(0, 50)] public int Children { get; set; }
    [Range(0, 20)] public int Infants { get; set; }
    public List<Guid> ExtraServiceIds { get; set; } = [];
    /// <summary>Ручная скидка 0–10% — только менеджер, с комментарием.</summary>
    [Range(typeof(decimal), "0", "100", ParseLimitsInInvariantCulture = true)] public decimal ManualDiscountPercent { get; set; }
    [MaxLength(1000)] public string? Comment { get; set; }
    /// <summary>Туристы можно указать сразу или позже через PUT /bookings/{id}/tourists.</summary>
    public List<TouristInputDto>? Tourists { get; set; }
}

/// <summary>Изменение брони (только New, ФТ-5.8) — стоимость пересчитывается.</summary>
public class UpdateBookingDto
{
    public Guid? RoomTypeId { get; set; }
    public Guid? MealPlanId { get; set; }
    [Range(1, 50)] public int Adults { get; set; } = 1;
    [Range(0, 50)] public int Children { get; set; }
    [Range(0, 20)] public int Infants { get; set; }
    public List<Guid> ExtraServiceIds { get; set; } = [];
    [Range(typeof(decimal), "0", "100", ParseLimitsInInvariantCulture = true)] public decimal ManualDiscountPercent { get; set; }
    [MaxLength(1000)] public string? Comment { get; set; }
}

public class TouristInputDto
{
    [Required(ErrorMessage = "Укажите фамилию туриста"), MaxLength(100)] public string LastName { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите имя туриста"), MaxLength(100)] public string FirstName { get; set; } = string.Empty;
    [Required] public DateOnly BirthDate { get; set; }
    [MaxLength(20)] public string? PassportNumber { get; set; }
    public DateOnly? PassportExpiry { get; set; }
}

public class UpdateTouristsDto
{
    [Required] public List<TouristInputDto> Tourists { get; set; } = [];
}

public class TouristDto
{
    public Guid Id { get; set; }
    public string LastName { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public DateOnly BirthDate { get; set; }
    public TouristCategory Category { get; set; }
    /// <summary>Паспорт видят только сотрудники агентства и сам клиент (9.1).</summary>
    public string? PassportNumber { get; set; }
    public DateOnly? PassportExpiry { get; set; }
}

public class CreatePaymentDto
{
    [Range(typeof(decimal), "0.01", "9999999999", ParseLimitsInInvariantCulture = true, ErrorMessage = "Сумма оплаты должна быть больше 0")]
    public decimal Amount { get; set; }
    [EnumDataType(typeof(PaymentMethod))] public PaymentMethod Method { get; set; }
    /// <summary>Дата оплаты; пусто — сейчас.</summary>
    public DateTime? PaidAt { get; set; }
    [MaxLength(1000)] public string? Comment { get; set; }
}

public class PaymentDto
{
    public Guid Id { get; set; }
    public PaymentType Type { get; set; }
    public PaymentMethod Method { get; set; }
    public decimal Amount { get; set; }
    public DateTime PaidAt { get; set; }
    public string? UserName { get; set; }
    public string? Comment { get; set; }
}

public class CancelBookingDto
{
    [Required(ErrorMessage = "Укажите причину отмены"), MaxLength(1000)]
    public string Reason { get; set; } = string.Empty;
}

public class StatusHistoryDto
{
    public BookingStatus? FromStatus { get; set; }
    public BookingStatus ToStatus { get; set; }
    public DateTime ChangedAt { get; set; }
    public Guid? UserId { get; set; }
    public string? UserName { get; set; }
    public string? Comment { get; set; }
}

public class BookingServiceLineDto
{
    public Guid ExtraServiceId { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public decimal Amount { get; set; }
}

/// <summary>Детали брони: туристы, услуги, оплаты, история (7.2).</summary>
public class BookingDto
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public BookingStatus Status { get; set; }
    public Guid ClientId { get; set; }
    public string ClientName { get; set; } = string.Empty;
    public Guid? ManagerId { get; set; }
    public Guid DepartureId { get; set; }
    public Guid TourId { get; set; }
    public string TourTitle { get; set; } = string.Empty;
    public string DestinationName { get; set; } = string.Empty;
    public string? MeetingPoint { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string? RoomTypeName { get; set; }
    public string? MealPlanName { get; set; }
    public Guid? RoomTypeId { get; set; }
    public Guid? MealPlanId { get; set; }
    public int AdultsCount { get; set; }
    public int ChildrenCount { get; set; }
    public int InfantsCount { get; set; }
    public decimal BaseAmount { get; set; }
    public decimal MealAmount { get; set; }
    public decimal ServicesAmount { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PrepaymentAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal DebtAmount { get; set; }
    public decimal PenaltyAmount { get; set; }
    /// <summary>Процент комиссии агентства на момент брони; 100 — тур агентства (12.6).</summary>
    public decimal? CommissionPercent { get; set; }
    public decimal? CommissionAmount { get; set; }
    public decimal? PartnerAmount { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }
    public string? Comment { get; set; }
    public List<TouristDto> Tourists { get; set; } = [];
    public List<BookingServiceLineDto> Services { get; set; } = [];
    public List<PaymentDto> Payments { get; set; } = [];
    public List<StatusHistoryDto> History { get; set; } = [];
    /// <summary>Предупреждения: например, нет паспортов для перехода в Paid.</summary>
    public List<string> Warnings { get; set; } = [];
}

/// <summary>Результат отмены: штраф и возврат.</summary>
public class CancelBookingResultDto
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public BookingStatus Status { get; set; }
    public int DaysBeforeStart { get; set; }
    public decimal PenaltyPercent { get; set; }
    public decimal PenaltyAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal RefundAmount { get; set; }
}

/// <summary>ФТ-5.6: статус, даты выезда, клиент, менеджер, направление. SortBy: createdAt (по умолчанию), startDate, total.</summary>
public class BookingFilter : PagedFilter
{
    public BookingStatus? Status { get; set; }
    public DateOnly? StartFrom { get; set; }
    public DateOnly? StartTo { get; set; }
    public Guid? ClientId { get; set; }
    public Guid? ManagerId { get; set; }
    public Guid? DestinationId { get; set; }
    /// <summary>Поиск по номеру брони.</summary>
    public string? Number { get; set; }
}
