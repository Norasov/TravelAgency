using TravelAgency.Application.Common;
using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Tours;

public class CreateTourDto
{
    [Required(ErrorMessage = "Укажите название тура"), MaxLength(150)]
    public string Title { get; set; } = string.Empty;
    /// <summary>Английская версия (ФТ-14.2); пусто — при Accept-Language: en отдаётся русский текст.</summary>
    [MaxLength(150)] public string? TitleEn { get; set; }
    [MaxLength(150)] public string? TitleTg { get; set; }
    [Required] public Guid DestinationId { get; set; }
    /// <summary>Отель; у внутреннего тура выходного дня может не быть (12.3). Для зарубежного тура обязателен.</summary>
    public Guid? HotelId { get; set; }
    [EnumDataType(typeof(TourType))] public TourType TourType { get; set; }
    /// <summary>0 — однодневная поездка (EndDate = StartDate).</summary>
    [Range(0, 30, ErrorMessage = "Число ночей — от 0 до 30")]
    public int Nights { get; set; }
    /// <summary>Цена за 1 взрослого: перелёт + номер Standard, без питания.</summary>
    [Range(typeof(decimal), "0.01", "9999999999", ParseLimitsInInvariantCulture = true, ErrorMessage = "Базовая цена должна быть больше 0")]
    public decimal BasePrice { get; set; }
    /// <summary>Валюта BasePrice: TJS по умолчанию, для зарубежного тура также USD.</summary>
    [RegularExpression("^[A-Za-z]{3}$", ErrorMessage = "Валюта — код ISO 4217, например TJS или USD")]
    public string BasePriceCurrency { get; set; } = "TJS";
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    public string? Included { get; set; }
    public string? IncludedEn { get; set; }
    public string? IncludedTg { get; set; }
    [MaxLength(500), PhotoUrl] public string? ImageUrl { get; set; }
    /// <summary>Б-2: галерея по порядку, первое — главное (оно же ImageUrl). null — галерея не меняется.</summary>
    [MaxLength(PhotoGallery.MaxPhotos), PhotoUrl] public List<string>? PhotoUrls { get; set; }
    public bool IsActive { get; set; } = true;
    /// <summary>Место сбора: клиент получает его в письме после оплаты (ФТ-12.7).</summary>
    [MaxLength(300)] public string? MeetingPoint { get; set; }
    [Range(typeof(decimal), "-90", "90", ParseLimitsInInvariantCulture = true)] public decimal? Latitude { get; set; }
    [Range(typeof(decimal), "-180", "180", ParseLimitsInInvariantCulture = true)] public decimal? Longitude { get; set; }
    /// <summary>Минимальная группа (ФТ-12.5); 0 — без ограничения.</summary>
    [Range(0, 100, ErrorMessage = "Минимальная группа — от 0 до 100")]
    public int MinParticipants { get; set; }
    /// <summary>Языки гида — коды через запятую: ru,en,tg.</summary>
    [MaxLength(50), RegularExpression("^[a-z]{2}(,[a-z]{2})*$", ErrorMessage = "Языки гида — коды через запятую, например ru,en,tg")]
    public string? GuideLanguages { get; set; }
}

public class UpdateTourDto : CreateTourDto;

/// <summary>Решение модерации (ФТ-11.4): Approved или Rejected с причиной.</summary>
public class ModerationDto
{
    [EnumDataType(typeof(ModerationStatus))] public ModerationStatus Status { get; set; }
    [MaxLength(500)] public string? Comment { get; set; }
}

/// <summary>Э-5.3: краткая запись очереди модерации, без приватных данных партнёра.</summary>
public class PendingModerationItemDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string PartnerName { get; set; } = string.Empty;
    public string DestinationName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

/// <summary>Тур партнёра в его кабинете (GET /partners/me/tours): со статусом модерации и местом сбора.</summary>
public class PartnerTourDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string DestinationName { get; set; } = string.Empty;
    public TourType TourType { get; set; }
    public int Nights { get; set; }
    public decimal BasePrice { get; set; }
    public string? MeetingPoint { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public int MinParticipants { get; set; }
    public bool IsActive { get; set; }
    public ModerationStatus ModerationStatus { get; set; }
    public string? ModerationComment { get; set; }
    public int DeparturesCount { get; set; }
}

/// <summary>Карточка тура (ФТ-4.4): описание, отель, ближайшие выезды со свободными местами и ценой «от».</summary>
public class TourDto
{
    /// <summary>Копия для ответа: объект из кэша не изменяется.</summary>
    public TourDto Copy() => (TourDto)MemberwiseClone();

    public Guid Id { get; set; }
    public int? AltitudeMeters { get; set; }
    public string Title { get; set; } = string.Empty;
    /// <summary>Б-14: исходный английский перевод (null — нет), чтобы редактор не угадывал его по Accept-Language.</summary>
    public string? TitleEn { get; set; }
    public string? TitleTg { get; set; }
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public Guid? HotelId { get; set; }
    public string? HotelName { get; set; }
    public int? HotelStars { get; set; }
    public TourType TourType { get; set; }
    public int Nights { get; set; }
    /// <summary>Цена за 1 взрослого в валюте тура (<see cref="BasePriceCurrency"/>); PriceFrom — уже в сомони.</summary>
    public decimal BasePrice { get; set; }
    public string BasePriceCurrency { get; set; } = "TJS";
    public string? Description { get; set; }
    public string? DescriptionEn { get; set; }
    public string? DescriptionTg { get; set; }
    public string? Included { get; set; }
    public string? IncludedEn { get; set; }
    public string? IncludedTg { get; set; }
    public string? ImageUrl { get; set; }
    /// <summary>Б-2: фото галереи по порядку; первое — главное.</summary>
    public List<string> Photos { get; set; } = [];
    public string? MeetingPoint { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public bool IsActive { get; set; }
    /// <summary>Направление в домашней стране (Localization:HomeCountry).</summary>
    public bool IsDomestic { get; set; }
    /// <summary>Пусто — тур агентства.</summary>
    public Guid? PartnerId { get; set; }
    public string? PartnerName { get; set; }
    public int MinParticipants { get; set; }
    public string? GuideLanguages { get; set; }
    public ModerationStatus ModerationStatus { get; set; }
    /// <summary>Цена «от» в сомони.</summary>
    public decimal? PriceFrom { get; set; }
    /// <summary>PriceFrom в USD с пометкой «≈».</summary>
    public List<Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
    public List<DepartureListItemDto> NearestDepartures { get; set; } = [];
}

public class TourListItemDto
{
    public Guid Id { get; set; }
    public int? AltitudeMeters { get; set; }
    public bool IsActive { get; set; }
    public ModerationStatus ModerationStatus { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public string? HotelName { get; set; }
    public int? HotelStars { get; set; }
    public bool IsDomestic { get; set; }
    public Guid? PartnerId { get; set; }
    public string? GuideLanguages { get; set; }
    public TourType TourType { get; set; }
    public int Nights { get; set; }
    public decimal BasePrice { get; set; }
    public string BasePriceCurrency { get; set; } = "TJS";
    /// <summary>Цена «от» в сомони — 1 взрослый, Standard, без питания, по самому дешёвому подходящему выезду.</summary>
    public decimal? PriceFrom { get; set; }
    public List<Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
    public DateOnly? NearestDeparture { get; set; }
    public string? ImageUrl { get; set; }
}

/// <summary>Поиск для списка сотрудника, включая неактивные туры и объекты на модерации.</summary>
public class StaffTourFilter : Common.Filters.PagedFilter
{
    [MaxLength(150)] public string? Search { get; set; }
}

/// <summary>
/// Фильтр каталога (ФТ-4.3). Каждое поле добавляется в IQueryable, только если заполнено.
/// SortBy: price (по умолчанию), title, nights, date, popularity (действующие брони, больше сначала).
/// </summary>
public class TourFilter : Common.Filters.PagedFilter
{
    public Guid? CountryId { get; set; }
    public Guid? DestinationId { get; set; }
    public TourType? TourType { get; set; }
    public DateOnly? DateFrom { get; set; }
    public DateOnly? DateTo { get; set; }
    public decimal? PriceFrom { get; set; }
    public decimal? PriceTo { get; set; }
    public int? Nights { get; set; }
    public int? HotelStars { get; set; }
    /// <summary>Только выезды со свободными местами.</summary>
    public bool? OnlyAvailable { get; set; }
    /// <summary>true — только внутренние туры, false — только зарубежные (ФТ-12.2).</summary>
    public bool? Domestic { get; set; }
    /// <summary>Выезды на ближайшие выходные (пятница–воскресенье по Asia/Dushanbe).</summary>
    public bool? Weekend { get; set; }
    public Guid? PartnerId { get; set; }
    /// <summary>Язык гида: ru, en, tg.</summary>
    [MaxLength(2)] public string? GuideLanguage { get; set; }
}
