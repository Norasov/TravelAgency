using TravelAgency.Application.Common;
using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Partners;

/// <summary>ФТ-11.1: регистрация партнёра. Роль не передаётся — всегда Partner, статус — Pending.</summary>
public class RegisterPartnerDto
{
    [Required(ErrorMessage = "Укажите email"), EmailAddress(ErrorMessage = "Неверный формат email"), MaxLength(256)]
    public string Email { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите пароль"), MaxLength(100)]
    public string Password { get; set; } = string.Empty;
    /// <summary>Контактное лицо.</summary>
    [Required(ErrorMessage = "Укажите контактное лицо"), MaxLength(200)]
    public string FullName { get; set; } = string.Empty;
    [EnumDataType(typeof(PartnerType))] public PartnerType Type { get; set; }
    [Required(ErrorMessage = "Укажите название"), MaxLength(200)]
    public string CompanyName { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите телефон"), MaxLength(30)]
    public string Phone { get; set; } = string.Empty;
    /// <summary>Основной регион (направление в домашней стране).</summary>
    public Guid? DestinationId { get; set; }
    [MaxLength(500)] public string? PayoutDetails { get; set; }
}

/// <summary>PUT /partners/me: профиль партнёра. Статус и комиссию меняет только Admin.</summary>
public class UpdatePartnerProfileDto
{
    [Required(ErrorMessage = "Укажите название"), MaxLength(200)]
    public string CompanyName { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите телефон"), MaxLength(30)]
    public string Phone { get; set; } = string.Empty;
    public Guid? DestinationId { get; set; }
    [MaxLength(500)] public string? PayoutDetails { get; set; }
    [MaxLength(500), PhotoUrl] public string? AvatarUrl { get; set; }
    [MaxLength(2000)] public string? AboutRu { get; set; }
    [MaxLength(2000)] public string? AboutTg { get; set; }
    [MaxLength(2000)] public string? AboutEn { get; set; }
}

/// <summary>ФТ-11.2: Admin одобряет или блокирует партнёра и задаёт процент комиссии.</summary>
public class ChangePartnerStatusDto
{
    [EnumDataType(typeof(PartnerStatus))] public PartnerStatus Status { get; set; }
    /// <summary>0–30%. Пусто — процент не меняется. Старые брони не пересчитываются (12.6).</summary>
    [Range(typeof(decimal), "0", "30", ParseLimitsInInvariantCulture = true, ErrorMessage = "Комиссия — от 0 до 30%")]
    public decimal? CommissionPercent { get; set; }
}

public class PartnerDto
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public PartnerType Type { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    /// <summary>В читаемом виде: +992 90 123 4567.</summary>
    public string Phone { get; set; } = string.Empty;
    public Guid? DestinationId { get; set; }
    public string? DestinationName { get; set; }
    public decimal CommissionPercent { get; set; }
    public PartnerStatus Status { get; set; }
    public string? PayoutDetails { get; set; }
    public string? AvatarUrl { get; set; }
    public string? AboutRu { get; set; }
    public string? AboutTg { get; set; }
    public string? AboutEn { get; set; }
    public DateTime CreatedAt { get; set; }
    public int ToursCount { get; set; }
}

/// <summary>Только публичные поля одобренного партнёра; телефон и реквизиты сюда не попадают.</summary>
public class PublicPartnerDto
{
    public Guid Id { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public PartnerType Type { get; set; }
    public string? DestinationName { get; set; }
    public string? AvatarUrl { get; set; }
    public string? AboutRu { get; set; }
    public string? AboutTg { get; set; }
    public string? AboutEn { get; set; }
    public List<PublicPartnerObjectDto> Tours { get; set; } = [];
    public List<PublicPartnerObjectDto> Guesthouses { get; set; } = [];
}

public class PublicPartnerObjectDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? ImageUrl { get; set; }
    public string DestinationName { get; set; } = string.Empty;
}

public class PartnerFilter : PagedFilter
{
    public PartnerStatus? Status { get; set; }
    public PartnerType? Type { get; set; }
    /// <summary>Поиск по названию или email.</summary>
    [MaxLength(100)] public string? Search { get; set; }
}

/// <summary>Турист в брони партнёра — ФИО без паспортных данных (ФТ-11.5).</summary>
public class PartnerTouristDto
{
    public string LastName { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public TouristCategory Category { get; set; }
}

/// <summary>Бронь на объект партнёра (GET /partners/me/bookings): без паспортов.</summary>
public class PartnerBookingDto
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    /// <summary>Tour или Guesthouse.</summary>
    public string Kind { get; set; } = "Tour";
    public string ObjectTitle { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public BookingStatus Status { get; set; }
    public int Persons { get; set; }
    public string ClientName { get; set; } = string.Empty;
    public string ClientPhone { get; set; } = string.Empty;
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public decimal CommissionAmount { get; set; }
    public decimal PartnerAmount { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<PartnerTouristDto> Tourists { get; set; } = [];
}

public class PartnerBookingFilter : PagedFilter
{
    /// <summary>Tour или Guesthouse; пусто — оба вида.</summary>
    [RegularExpression("(?i)^(tour|guesthouse)$", ErrorMessage = "Kind — Tour или Guesthouse")] public string? Kind { get; set; }
    public BookingStatus? Status { get; set; }
    public DateOnly? DateFrom { get; set; }
    public DateOnly? DateTo { get; set; }
}
