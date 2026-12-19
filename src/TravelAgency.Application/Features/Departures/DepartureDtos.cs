using System.ComponentModel.DataAnnotations;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Departures;

public class CreateDepartureDto
{
    [Required(ErrorMessage = "Укажите дату начала")]
    public DateOnly StartDate { get; set; }
    [Range(1, 1000, ErrorMessage = "Число мест должно быть больше 0")]
    public int TotalSeats { get; set; }
    [Range(typeof(decimal), "0.80", "2.00", ParseLimitsInInvariantCulture = true, ErrorMessage = "Сезонный коэффициент — от 0.80 до 2.00")]
    public decimal SeasonCoefficient { get; set; } = 1.00m;
}

public class UpdateDepartureDto
{
    [Range(1, 1000, ErrorMessage = "Число мест должно быть больше 0")]
    public int TotalSeats { get; set; }
    [Range(typeof(decimal), "0.80", "2.00", ParseLimitsInInvariantCulture = true, ErrorMessage = "Сезонный коэффициент — от 0.80 до 2.00")]
    public decimal SeasonCoefficient { get; set; }
}

public class DepartureDto
{
    public Guid Id { get; set; }
    public Guid TourId { get; set; }
    public string TourTitle { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public int TotalSeats { get; set; }
    public int ReservedSeats { get; set; }
    public int FreeSeats { get; set; }
    public decimal SeasonCoefficient { get; set; }
    public DepartureStatus Status { get; set; }
    public decimal PriceFrom { get; set; }
    public List<Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
}

public class DepartureListItemDto
{
    public Guid Id { get; set; }
    public int TotalSeats { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public int FreeSeats { get; set; }
    public decimal SeasonCoefficient { get; set; }
    public DepartureStatus Status { get; set; }
    public decimal PriceFrom { get; set; }
    public List<Currencies.ApproxPriceDto> ApproxPrices { get; set; } = [];
}

public class CancelDepartureDto
{
    [Required(ErrorMessage = "Укажите причину отмены"), MaxLength(1000)]
    public string Reason { get; set; } = string.Empty;
}
