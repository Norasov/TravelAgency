using System.Linq.Expressions;
using TravelAgency.Application.Common;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Tours;

/// <summary>Проекции туров в DTO на стороне БД (Select), общие для каталога и страницы направления.</summary>
public static class TourProjections
{
    /// <summary>
    /// Элемент каталога. Цена «от» — 1 взрослый, Standard, без питания: BasePrice × k_season
    /// по самому дешёвому открытому выезду со свободными местами, начиная с <paramref name="today"/>.
    /// Округление до целого — после загрузки (<see cref="RoundPrices"/>).
    /// </summary>
    public static Expression<Func<Tour, TourListItemDto>> ToListItem(DateOnly today, string homeCountry) => t => new TourListItemDto
    {
        Id = t.Id,
        Title = t.Title,
        DestinationId = t.DestinationId,
        DestinationName = t.Destination!.Name,
        CountryName = t.Destination.Country!.Name,
        HotelName = t.Hotel != null ? t.Hotel.Name : null,
        HotelStars = t.Hotel != null ? t.Hotel.Stars : null,
        IsDomestic = t.Destination.Country.Name == homeCountry,
        PartnerId = t.PartnerId,
        GuideLanguages = t.GuideLanguages,
        TourType = t.TourType,
        Nights = t.Nights,
        BasePrice = t.BasePrice,
        ImageUrl = t.ImageUrl,
        PriceFrom = t.Departures
            .Where(d => d.Status == DepartureStatus.Open && d.StartDate > today && d.ReservedSeats < d.TotalSeats)
            .Min(d => (decimal?)(t.BasePrice * d.SeasonCoefficient)),
        NearestDeparture = t.Departures
            .Where(d => d.Status == DepartureStatus.Open && d.StartDate > today && d.ReservedSeats < d.TotalSeats)
            .Min(d => (DateOnly?)d.StartDate)
    };

    public static List<TourListItemDto> RoundPrices(this List<TourListItemDto> items)
    {
        foreach (var item in items)
        {
            item.PriceFrom = item.PriceFrom is null ? null : Money.Round(item.PriceFrom.Value);
        }
        return items;
    }
}
