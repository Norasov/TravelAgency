using TravelAgency.Application.Common;
using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Guesthouses;

/// <summary>ФТ-13.1: гостевой дом партнёра (русский и английский текст). PartnerId — из токена.</summary>
public class CreateGuesthouseDto
{
    [Required] public Guid DestinationId { get; set; }
    [Required(ErrorMessage = "Укажите название"), MaxLength(150)] public string Name { get; set; } = string.Empty;
    [MaxLength(150)] public string? NameEn { get; set; }
    [MaxLength(150)] public string? NameTg { get; set; }
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    [MaxLength(300)] public string? Address { get; set; }
    [Range(0, 9000)] public int? AltitudeMeters { get; set; }
    [Range(typeof(decimal), "-90", "90", ParseLimitsInInvariantCulture = true)] public decimal? Latitude { get; set; }
    [Range(typeof(decimal), "-180", "180", ParseLimitsInInvariantCulture = true)] public decimal? Longitude { get; set; }
    /// <summary>Телефон дома; клиент видит его только после оплаты брони.</summary>
    [MaxLength(30)] public string? Phone { get; set; }
    [MaxLength(500), PhotoUrl] public string? ImageUrl { get; set; }
    /// <summary>Б-2: галерея по порядку, первое — главное (оно же ImageUrl). null — галерея не меняется.</summary>
    [MaxLength(PhotoGallery.MaxPhotos), PhotoUrl] public List<string>? PhotoUrls { get; set; }
    public bool BreakfastIncluded { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateGuesthouseDto : CreateGuesthouseDto;

/// <summary>Карточка дома (ФТ-13.3): комнаты, цены, свободные комнаты на даты.</summary>
public class GuesthouseDto
{
    public Guid Id { get; set; }
    public int? AltitudeMeters { get; set; }
    public int? DestinationAltitudeMeters { get; set; }
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameTg { get; set; }
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    public string? Address { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    /// <summary>Телефон дома или партнёра — только сотруднику, партнёру и клиенту с оплаченной бронью (ФТ-13.3).</summary>
    public string? Phone { get; set; }
    public string? ImageUrl { get; set; }
    /// <summary>Б-2: фото галереи по порядку; первое — главное.</summary>
    public List<string> Photos { get; set; } = [];
    public bool BreakfastIncluded { get; set; }
    public bool IsActive { get; set; }
    public ModerationStatus ModerationStatus { get; set; }
    public decimal? PriceFrom { get; set; }
    /// <summary>PriceFrom в USD с пометкой «≈».</summary>
    public List<Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
    public DateOnly? CheckIn { get; set; }
    public DateOnly? CheckOut { get; set; }
    public List<GuesthouseRoomDto> Rooms { get; set; } = [];
}

public class GuesthouseListItemDto
{
    public Guid Id { get; set; }
    public int? AltitudeMeters { get; set; }
    public string Name { get; set; } = string.Empty;
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public bool BreakfastIncluded { get; set; }
    /// <summary>Самая дешёвая подходящая комната за ночь.</summary>
    public decimal? PriceFrom { get; set; }
    public List<Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
    /// <summary>Свободных комнат на все ночи выбранных дат (если даты заданы).</summary>
    public int? FreeRooms { get; set; }
}

/// <summary>
/// ФТ-13.2: фильтр каталога. CheckIn и CheckOut задаются вместе; OnlyAvailable требует даты.
/// SortBy: price (по умолчанию), name, date (новые объекты сначала), popularity (действующие брони, больше сначала).
/// </summary>
public class GuesthouseFilter : PagedFilter
{
    public Guid? DestinationId { get; set; }
    public DateOnly? CheckIn { get; set; }
    public DateOnly? CheckOut { get; set; }
    [Range(1, 100)] public int? Guests { get; set; }
    public decimal? PriceFrom { get; set; }
    public decimal? PriceTo { get; set; }
    public bool? Breakfast { get; set; }
    public bool? OnlyAvailable { get; set; }
}

public class CreateRoomDto
{
    [Required(ErrorMessage = "Укажите название комнаты"), MaxLength(100)] public string Name { get; set; } = string.Empty;
    [MaxLength(100)] public string? NameEn { get; set; }
    [MaxLength(100)] public string? NameTg { get; set; }
    [Range(1, 10, ErrorMessage = "Вместимость — от 1 до 10 мест")] public int Capacity { get; set; }
    [Range(1, 100, ErrorMessage = "Количество комнат — от 1 до 100")] public int Quantity { get; set; }
    /// <summary>Цена за комнату за ночь, сомони.</summary>
    [Range(typeof(decimal), "0.01", "9999999999", ParseLimitsInInvariantCulture = true, ErrorMessage = "Цена за ночь должна быть больше 0")]
    public decimal PricePerNight { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateRoomDto : CreateRoomDto;

public class GuesthouseRoomDto
{
    public Guid Id { get; set; }
    public Guid GuesthouseId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? NameEn { get; set; }
    public string? NameTg { get; set; }
    public int Capacity { get; set; }
    public int Quantity { get; set; }
    public decimal PricePerNight { get; set; }
    public List<Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
    public bool IsActive { get; set; }
    /// <summary>Свободно на все ночи выбранных дат (если даты заданы).</summary>
    public int? FreeRooms { get; set; }
}

/// <summary>Дом в кабинете партнёра (GET /partners/me/guesthouses).</summary>
public class PartnerGuesthouseDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string DestinationName { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public ModerationStatus ModerationStatus { get; set; }
    public string? ModerationComment { get; set; }
    public int RoomTypesCount { get; set; }
    public int RoomsTotal { get; set; }
}

/// <summary>ФТ-13.10: загрузка по ночам.</summary>
public class RoomCalendarDto
{
    public Guid RoomId { get; set; }
    public string RoomName { get; set; } = string.Empty;
    public int Quantity { get; set; }
    public List<CalendarDayDto> Days { get; set; } = [];
}

public class CalendarDayDto
{
    public DateOnly Date { get; set; }
    public int Booked { get; set; }
    public int Blocked { get; set; }
    public int Free { get; set; }
}

/// <summary>
/// ФТ-13.6: закрыть или открыть даты From–To (включительно). BlockedCount — сколько комнат закрыто на каждую дату
/// (0 — открыть). Нельзя закрыть больше, чем свободно сверх броней, — 409.
/// </summary>
public class BlockDatesDto
{
    [Required] public DateOnly From { get; set; }
    [Required] public DateOnly To { get; set; }
    [Range(0, 100)] public int BlockedCount { get; set; }
}

public class CreateGuesthouseBookingDto
{
    /// <summary>Указывает только сотрудник; клиент бронирует на себя (ClientId из токена).</summary>
    public Guid? ClientId { get; set; }
    [Required] public Guid RoomId { get; set; }
    [Required] public DateOnly CheckIn { get; set; }
    [Required] public DateOnly CheckOut { get; set; }
    [Range(1, 20, ErrorMessage = "Комнат — от 1 до 20")] public int RoomsCount { get; set; } = 1;
    [Range(1, 200, ErrorMessage = "Гостей — от 1")] public int GuestsCount { get; set; } = 1;
    /// <summary>Ручная скидка до 10% — только менеджер (ФТ-13.4).</summary>
    [Range(typeof(decimal), "0", "100", ParseLimitsInInvariantCulture = true)] public decimal ManualDiscountPercent { get; set; }
    [MaxLength(1000)] public string? Comment { get; set; }
}

public class GuesthouseBookingDto
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public BookingStatus Status { get; set; }
    public Guid ClientId { get; set; }
    public string ClientName { get; set; } = string.Empty;
    public Guid GuesthouseId { get; set; }
    public string GuesthouseName { get; set; } = string.Empty;
    public string? Address { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public Guid RoomId { get; set; }
    public string RoomName { get; set; } = string.Empty;
    public DateOnly CheckIn { get; set; }
    public DateOnly CheckOut { get; set; }
    public int Nights { get; set; }
    public int RoomsCount { get; set; }
    public int GuestsCount { get; set; }
    public decimal PricePerNight { get; set; }
    public decimal DiscountPercent { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PrepaymentAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal DebtAmount { get; set; }
    public decimal PenaltyAmount { get; set; }
    /// <summary>Доли — только сотрудникам.</summary>
    public decimal? CommissionPercent { get; set; }
    public decimal? CommissionAmount { get; set; }
    public decimal? PartnerAmount { get; set; }
    /// <summary>Телефон дома — после оплаты (ФТ-13.3).</summary>
    public string? Phone { get; set; }
    public DateTime ExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ConfirmedAt { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelReason { get; set; }
    public string? Comment { get; set; }
    public List<Bookings.PaymentDto> Payments { get; set; } = [];
    public List<Bookings.StatusHistoryDto> History { get; set; } = [];
}

public class GuesthouseBookingListItemDto
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public BookingStatus Status { get; set; }
    public string ClientName { get; set; } = string.Empty;
    public string GuesthouseName { get; set; } = string.Empty;
    public string RoomName { get; set; } = string.Empty;
    public DateOnly CheckIn { get; set; }
    public DateOnly CheckOut { get; set; }
    public int RoomsCount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Фильтр списка броней гостевых домов (M). SortBy: created (по умолчанию), checkin, total.</summary>
public class GuesthouseBookingFilter : PagedFilter
{
    public BookingStatus? Status { get; set; }
    public Guid? GuesthouseId { get; set; }
    public Guid? ClientId { get; set; }
    public DateOnly? DateFrom { get; set; }
    public DateOnly? DateTo { get; set; }
    [MaxLength(20)] public string? Number { get; set; }
}
