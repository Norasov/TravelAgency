using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

public class DepartureService(IAppDbContext db, IMapper mapper, IDateTimeProvider clock, ILogger<DepartureService> logger)
    : IDepartureService
{
    /// <summary>Выезды тура, начиная с сегодняшнего дня.</summary>
    public async Task<GenericResponse<List<DepartureListItemDto>>> GetByTourAsync(Guid tourId, CancellationToken ct)
    {
        var basePrice = await db.Tours.Where(t => t.Id == tourId).Select(t => (decimal?)t.BasePrice).FirstOrDefaultAsync(ct);
        if (basePrice is null)
        {
            return GenericResponse<List<DepartureListItemDto>>.NotFound("Тур не найден");
        }

        var today = clock.Today;
        var items = await db.TourDepartures.AsNoTracking()
            .Where(d => d.TourId == tourId && d.StartDate >= today)
            .OrderBy(d => d.StartDate)
            .ProjectTo<DepartureListItemDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);
        items.ForEach(d => d.PriceFrom = Money.Round(basePrice.Value * d.SeasonCoefficient));

        return GenericResponse<List<DepartureListItemDto>>.Ok(items);
    }

    /// <summary>ФТ-4.2, ФТ-4.5: выезд не в прошлом, дата окончания = StartDate + Nights.</summary>
    public async Task<GenericResponse<DepartureDto>> CreateAsync(Guid tourId, CreateDepartureDto dto, CancellationToken ct)
    {
        var tour = await db.Tours.AsNoTracking().FirstOrDefaultAsync(t => t.Id == tourId, ct);
        if (tour is null)
        {
            return GenericResponse<DepartureDto>.NotFound("Тур не найден");
        }
        if (dto.StartDate < clock.Today)
        {
            return GenericResponse<DepartureDto>.Fail("Нельзя создать выезд в прошлом");
        }

        var departure = mapper.Map<TourDeparture>(dto);
        departure.Id = Guid.NewGuid();
        departure.TourId = tourId;
        departure.EndDate = dto.StartDate.AddDays(tour.Nights);
        departure.ReservedSeats = 0;
        departure.Status = DepartureStatus.Open;
        db.TourDepartures.Add(departure);
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Выезд {DepartureId} тура {TourId} создан на {StartDate}", departure.Id, tourId, departure.StartDate);
        return GenericResponse<DepartureDto>.Created(await GetDtoAsync(departure.Id, ct), "Выезд создан");
    }

    /// <summary>
    /// Изменить число мест и коэффициент. TotalSeats нельзя сделать меньше уже забронированных мест (ФТ-4.5):
    /// проверка и запись — одним атомарным UPDATE с условием, чтобы не разойтись с параллельной бронью.
    /// </summary>
    public async Task<GenericResponse<DepartureDto>> UpdateAsync(Guid id, UpdateDepartureDto dto, CancellationToken ct)
    {
        var departure = await db.TourDepartures.AsNoTracking().FirstOrDefaultAsync(d => d.Id == id, ct);
        if (departure is null)
        {
            return GenericResponse<DepartureDto>.NotFound("Выезд не найден");
        }
        if (departure.Status is DepartureStatus.Cancelled or DepartureStatus.Completed)
        {
            return GenericResponse<DepartureDto>.Conflict("Отменённый или завершённый выезд изменить нельзя");
        }

        var updated = await db.TourDepartures
            .Where(d => d.Id == id && d.ReservedSeats <= dto.TotalSeats)
            .ExecuteUpdateAsync(s => s
                .SetProperty(d => d.TotalSeats, dto.TotalSeats)
                .SetProperty(d => d.SeasonCoefficient, dto.SeasonCoefficient), ct);
        if (updated == 0)
        {
            return GenericResponse<DepartureDto>.Conflict(
                $"Нельзя уменьшить число мест ниже уже забронированных ({departure.ReservedSeats})");
        }

        logger.LogInformation("Выезд {DepartureId} изменён: мест {TotalSeats}, коэффициент {Season}", id, dto.TotalSeats, dto.SeasonCoefficient);
        return GenericResponse<DepartureDto>.Ok(await GetDtoAsync(id, ct), "Выезд изменён");
    }

    private async Task<DepartureDto> GetDtoAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == id)
            .ProjectTo<DepartureDto>(mapper.ConfigurationProvider)
            .FirstAsync(ct);
        var basePrice = await db.TourDepartures.Where(d => d.Id == id).Select(d => d.Tour!.BasePrice).FirstAsync(ct);
        dto.PriceFrom = Money.Round(basePrice * dto.SeasonCoefficient);
        return dto;
    }
}
