using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Tours;

public class CreateTourDto
{
    [Required(ErrorMessage = "Укажите название тура"), MaxLength(150)]
    public string Title { get; set; } = string.Empty;
    [Required] public Guid DestinationId { get; set; }
    [Required] public Guid HotelId { get; set; }
    [EnumDataType(typeof(TourType))] public TourType TourType { get; set; }
    [Range(1, 30, ErrorMessage = "Число ночей — от 1 до 30")]
    public int Nights { get; set; }
    /// <summary>Цена за 1 взрослого: перелёт + номер Standard, без питания.</summary>
    [Range(typeof(decimal), "0.01", "9999999999", ParseLimitsInInvariantCulture = true, ErrorMessage = "Базовая цена должна быть больше 0")]
    public decimal BasePrice { get; set; }
    public string? Description { get; set; }
    public string? Included { get; set; }
    [MaxLength(500), Url] public string? ImageUrl { get; set; }
    public bool IsActive { get; set; } = true;
}

public class UpdateTourDto : CreateTourDto;

/// <summary>Карточка тура (ФТ-4.4): описание, отель, ближайшие выезды со свободными местами и ценой «от».</summary>
public class TourDto
{
    /// <summary>Копия для ответа: объект из кэша не изменяется.</summary>
    public TourDto Copy() => (TourDto)MemberwiseClone();

    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public Guid HotelId { get; set; }
    public string HotelName { get; set; } = string.Empty;
    public int HotelStars { get; set; }
    public TourType TourType { get; set; }
    public int Nights { get; set; }
    public decimal BasePrice { get; set; }
    public string? Description { get; set; }
    public string? Included { get; set; }
    public string? ImageUrl { get; set; }
    public bool IsActive { get; set; }
    public decimal? PriceFrom { get; set; }
    public List<DepartureListItemDto> NearestDepartures { get; set; } = [];
}

public class TourListItemDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public Guid DestinationId { get; set; }
    public string DestinationName { get; set; } = string.Empty;
    public string CountryName { get; set; } = string.Empty;
    public string HotelName { get; set; } = string.Empty;
    public int HotelStars { get; set; }
    public TourType TourType { get; set; }
    public int Nights { get; set; }
    public decimal BasePrice { get; set; }
    /// <summary>Цена «от» — 1 взрослый, Standard, без питания, по самому дешёвому подходящему выезду.</summary>
    public decimal? PriceFrom { get; set; }
    public DateOnly? NearestDeparture { get; set; }
    public string? ImageUrl { get; set; }
}

/// <summary>
/// Фильтр каталога (ФТ-4.3). Каждое поле добавляется в IQueryable, только если заполнено.
/// SortBy: price (по умолчанию), title, nights, date.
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
}
