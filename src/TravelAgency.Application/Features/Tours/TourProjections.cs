using System.Linq.Expressions;
using TravelAgency.Application.Common;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Tours;

/// <summary>Проекции туров в DTO на стороне БД (Select), общие для каталога и страницы направления.</summary>
public static class TourProjections
{
    /// <summary>
    /// Элемент каталога. Цена «от» в сомони — 1 взрослый, Standard, без питания: BasePrice × курс × k_season
    /// по самому дешёвому открытому выезду со свободными местами, начиная с <paramref name="today"/>.
    /// При <paramref name="en"/> названия берутся из *En, если перевод есть (ФТ-14.2).
    /// Округление до целого и ориентировочные цены — после загрузки (<see cref="RoundPrices"/>).
    /// </summary>
    public static Expression<Func<Tour, TourListItemDto>> ToListItem(DateOnly today, string homeCountry, bool en, bool tg) => t => new TourListItemDto
    {
        Id = t.Id,
        AltitudeMeters = t.Destination!.AltitudeMeters,
        IsActive = t.IsActive,
        ModerationStatus = t.ModerationStatus,
        Title = tg && t.TitleTg != null ? t.TitleTg : en && t.TitleEn != null ? t.TitleEn : t.Title,
        DestinationId = t.DestinationId,
        DestinationName = tg && t.Destination!.NameTg != null ? t.Destination.NameTg : en && t.Destination!.NameEn != null ? t.Destination.NameEn : t.Destination!.Name,
        CountryName = tg && t.Destination.Country!.NameTg != null ? t.Destination.Country.NameTg : en && t.Destination.Country!.NameEn != null ? t.Destination.Country.NameEn : t.Destination.Country!.Name,
        HotelName = t.Hotel == null ? null : tg && t.Hotel.NameTg != null ? t.Hotel.NameTg : en && t.Hotel.NameEn != null ? t.Hotel.NameEn : t.Hotel.Name,
        HotelStars = t.Hotel != null ? t.Hotel.Stars : null,
        IsDomestic = t.Destination.Country.Name == homeCountry,
        PartnerId = t.PartnerId,
        GuideLanguages = t.GuideLanguages,
        TourType = t.TourType,
        Nights = t.Nights,
        BasePrice = t.BasePrice,
        BasePriceCurrency = t.BasePriceCurrency,
        ImageUrl = t.ImageUrl,
        PriceFrom = t.Departures
            .Where(d => d.Status == DepartureStatus.Open && d.StartDate > today && d.ReservedSeats < d.TotalSeats)
            .Min(d => (decimal?)(t.BasePrice * t.Currency!.RateToTjs * d.SeasonCoefficient)),
        NearestDeparture = t.Departures
            .Where(d => d.Status == DepartureStatus.Open && d.StartDate > today && d.ReservedSeats < d.TotalSeats)
            .Min(d => (DateOnly?)d.StartDate)
    };

    public static List<TourListItemDto> RoundPrices(this List<TourListItemDto> items, ApproxPricer pricer)
    {
        foreach (var item in items)
        {
            item.PriceFrom = item.PriceFrom is null ? null : Money.Round(item.PriceFrom.Value);
            item.ApproxPrices = pricer.For(item.PriceFrom);
        }
        return items;
    }
}
