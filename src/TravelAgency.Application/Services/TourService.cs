using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

public class TourService(IAppDbContext db, IMapper mapper, IAppCache cache, IDateTimeProvider clock, ILogger<TourService> logger) : ITourService
{
    private const int NearestDeparturesCount = 5;

    /// <summary>
    /// Каталог (ФТ-4.3): фильтры добавляются в IQueryable, только если заполнены;
    /// затем Count → OrderBy → Skip/Take → Select в DTO (7.1).
    /// </summary>
    public async Task<PagedResponse<TourListItemDto>> GetCatalogAsync(TourFilter filter, CancellationToken ct)
    {
        var today = clock.Today;
        var query = db.Tours.AsNoTracking()
            .Where(t => t.IsActive && t.Destination!.IsActive)
            .WhereIf(filter.CountryId.HasValue, t => t.Destination!.CountryId == filter.CountryId)
            .WhereIf(filter.DestinationId.HasValue, t => t.DestinationId == filter.DestinationId)
            .WhereIf(filter.TourType.HasValue, t => t.TourType == filter.TourType)
            .WhereIf(filter.Nights.HasValue, t => t.Nights == filter.Nights)
            .WhereIf(filter.HotelStars.HasValue, t => t.Hotel!.Stars == filter.HotelStars);

        // Условия на выезды: даты, цена «от», свободные места. Тур попадает в каталог,
        // если у него есть хотя бы один открытый будущий выезд, подходящий под все условия сразу.
        var byDeparture = filter.DateFrom.HasValue || filter.DateTo.HasValue || filter.PriceFrom.HasValue ||
                          filter.PriceTo.HasValue || filter.OnlyAvailable == true;
        if (byDeparture)
        {
            var onlyAvailable = filter.OnlyAvailable == true;
            query = query.Where(t => t.Departures.Any(d =>
                d.Status == DepartureStatus.Open && d.StartDate > today &&
                (!filter.DateFrom.HasValue || d.StartDate >= filter.DateFrom) &&
                (!filter.DateTo.HasValue || d.StartDate <= filter.DateTo) &&
                (!filter.PriceFrom.HasValue || t.BasePrice * d.SeasonCoefficient >= filter.PriceFrom) &&
                (!filter.PriceTo.HasValue || t.BasePrice * d.SeasonCoefficient <= filter.PriceTo) &&
                (!onlyAvailable || d.ReservedSeats < d.TotalSeats)));
        }

        var total = await query.CountAsync(ct);

        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "title" => query.OrderByDir(t => t.Title, filter.SortDesc),
            "nights" => query.OrderByDir(t => t.Nights, filter.SortDesc),
            "date" => query.OrderByDir(t => t.Departures
                .Where(d => d.Status == DepartureStatus.Open && d.StartDate > today)
                .Min(d => (DateOnly?)d.StartDate), filter.SortDesc),
            _ => query.OrderByDir(t => t.BasePrice, filter.SortDesc)
        };

        var items = (await ordered.ThenBy(t => t.Id)
                .Page(filter)
                .Select(TourProjections.ToListItem(today))
                .ToListAsync(ct))
            .RoundPrices();

        return PagedResponse<TourListItemDto>.Create(items, total, filter);
    }

    /// <summary>Карточка тура (ФТ-4.4): описание, отель, ближайшие выезды со свободными местами и ценой «от».</summary>
    public async Task<GenericResponse<TourDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        // Описание тура — из кэша (9.3); выезды, места и цена всегда читаются из БД.
        var cached = await cache.GetOrCreateTourAsync(id, token => db.Tours.AsNoTracking()
            .Where(t => t.Id == id)
            .ProjectTo<TourDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(token), ct);
        if (cached is null)
        {
            cache.RemoveTour(id);
            return GenericResponse<TourDto>.NotFound("Тур не найден");
        }
        var dto = cached.Copy();

        var today = clock.Today;
        dto.NearestDepartures = await db.TourDepartures.AsNoTracking()
            .Where(d => d.TourId == id && d.Status == DepartureStatus.Open && d.StartDate > today && d.ReservedSeats < d.TotalSeats)
            .OrderBy(d => d.StartDate)
            .Take(NearestDeparturesCount)
            .ProjectTo<DepartureListItemDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);
        foreach (var departure in dto.NearestDepartures)
        {
            departure.PriceFrom = Money.Round(dto.BasePrice * departure.SeasonCoefficient);
        }
        dto.PriceFrom = dto.NearestDepartures.Count > 0 ? dto.NearestDepartures.Min(d => d.PriceFrom) : null;

        return GenericResponse<TourDto>.Ok(dto);
    }

    public async Task<GenericResponse<TourDto>> CreateAsync(CreateTourDto dto, CancellationToken ct)
    {
        var error = await ValidateAsync(dto, ct);
        if (error is not null)
        {
            return GenericResponse<TourDto>.Fail(error);
        }

        var tour = mapper.Map<Tour>(dto);
        tour.Id = Guid.NewGuid();
        tour.CreatedAt = clock.UtcNow;
        db.Tours.Add(tour);
        await db.SaveChangesAsync(ct);
        cache.RemoveTour(tour.Id);

        logger.LogInformation("Тур {TourId} создан", tour.Id);
        return GenericResponse<TourDto>.Created((await GetByIdAsync(tour.Id, ct)).Data!, "Тур создан");
    }

    public async Task<GenericResponse<TourDto>> UpdateAsync(Guid id, UpdateTourDto dto, CancellationToken ct)
    {
        var tour = await db.Tours.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tour is null)
        {
            return GenericResponse<TourDto>.NotFound("Тур не найден");
        }
        var error = await ValidateAsync(dto, ct);
        if (error is not null)
        {
            return GenericResponse<TourDto>.Fail(error);
        }
        if (dto.Nights != tour.Nights && await db.TourDepartures.AnyAsync(d => d.TourId == id, ct))
        {
            return GenericResponse<TourDto>.Conflict("Нельзя изменить число ночей у тура с выездами: даты выездов уже рассчитаны");
        }

        // Цены уже оформленных броней не меняются (3.6): они хранятся в самих бронях.
        mapper.Map(dto, tour);
        tour.UpdatedAt = clock.UtcNow;
        await db.SaveChangesAsync(ct);
        cache.RemoveTour(tour.Id);

        logger.LogInformation("Тур {TourId} изменён", id);
        return GenericResponse<TourDto>.Ok((await GetByIdAsync(id, ct)).Data!, "Тур изменён");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var tour = await db.Tours.FirstOrDefaultAsync(t => t.Id == id, ct);
        if (tour is null)
        {
            return GenericResponse.Fail("Тур не найден", 404);
        }
        if (await db.TourDepartures.AnyAsync(d => d.TourId == id, ct))
        {
            return GenericResponse.Fail("У тура есть выезды — удалить нельзя, сделайте его неактивным (IsActive = false)", 409);
        }

        db.Tours.Remove(tour);
        await db.SaveChangesAsync(ct);
        cache.RemoveTour(tour.Id);

        logger.LogInformation("Тур {TourId} удалён", id);
        return GenericResponse.Done("Тур удалён");
    }

    private async Task<string?> ValidateAsync(CreateTourDto dto, CancellationToken ct)
    {
        if (!await db.Destinations.AnyAsync(d => d.Id == dto.DestinationId, ct))
        {
            return "Направление не найдено";
        }
        var hotelDestination = await db.Hotels.Where(h => h.Id == dto.HotelId)
            .Select(h => (Guid?)h.DestinationId)
            .FirstOrDefaultAsync(ct);
        if (hotelDestination is null)
        {
            return "Отель не найден";
        }
        return hotelDestination != dto.DestinationId ? "Отель должен быть в том же направлении, что и тур" : null;
    }
}
