using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Destinations;
using TravelAgency.Application.Features.Hotels;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services;

public class DestinationService(IAppDbContext db, IMapper mapper, IAppCache cache, IDateTimeProvider clock,
    Microsoft.Extensions.Options.IOptions<Options.LocalizationOptions> home, ICurrencyService currencies, ILogger<DestinationService> logger)
    : IDestinationService
{
    public async Task<GenericResponse<List<DestinationListItemDto>>> GetAllAsync(CancellationToken ct)
    {
        var items = await cache.GetOrCreateAsync(CacheKeys.Destinations, token => db.Destinations.AsNoTracking()
            .OrderBy(d => d.Country!.Name).ThenBy(d => d.Name)
            .ProjectTo<DestinationListItemDto>(mapper.ConfigurationProvider, new { en = Common.AppLanguage.IsEnglish, tg = Common.AppLanguage.IsTajik })
            .ToListAsync(token), ct);
        return GenericResponse<List<DestinationListItemDto>>.Ok(items);
    }

    /// <summary>Страница направления (ФТ-3.3): описание, фото, отели и активные туры.</summary>
    public async Task<GenericResponse<DestinationDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.Destinations.AsNoTracking()
            .Where(d => d.Id == id)
            .ProjectTo<DestinationDto>(mapper.ConfigurationProvider, new { en = Common.AppLanguage.IsEnglish, tg = Common.AppLanguage.IsTajik })
            .FirstOrDefaultAsync(ct);
        if (dto is null)
        {
            return GenericResponse<DestinationDto>.NotFound("Направление не найдено");
        }

        dto.Hotels = await db.Hotels.AsNoTracking()
            .Where(h => h.DestinationId == id && h.IsActive)
            .OrderByDescending(h => h.Stars).ThenBy(h => h.Name)
            .ProjectTo<HotelListItemDto>(mapper.ConfigurationProvider, new { en = Common.AppLanguage.IsEnglish, tg = Common.AppLanguage.IsTajik })
            .ToListAsync(ct);

        var pricer = await currencies.GetPricerAsync(ct);
        dto.Tours = (await db.Tours.AsNoTracking()
                .Where(t => t.DestinationId == id)
                .Where(TourRules.PubliclyVisible)
                .OrderBy(t => t.BasePrice * t.Currency!.RateToTjs)
                .Select(TourProjections.ToListItem(clock.Today, home.Value.HomeCountry, Common.AppLanguage.IsEnglish, Common.AppLanguage.IsTajik))
                .ToListAsync(ct))
            .RoundPrices(pricer);

        return GenericResponse<DestinationDto>.Ok(dto);
    }

    public async Task<GenericResponse<DestinationDto>> CreateAsync(CreateDestinationDto dto, CancellationToken ct)
    {
        var error = await ValidateAsync(dto, null, ct);
        if (error is not null)
        {
            return error;
        }

        var destination = mapper.Map<Destination>(dto);
        destination.Id = Guid.NewGuid();
        db.Destinations.Add(destination);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Destinations, CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Направление {DestinationId} создано", destination.Id);
        return GenericResponse<DestinationDto>.Created((await GetByIdAsync(destination.Id, ct)).Data!, "Направление создано");
    }

    public async Task<GenericResponse<DestinationDto>> UpdateAsync(Guid id, UpdateDestinationDto dto, CancellationToken ct)
    {
        var destination = await db.Destinations.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (destination is null)
        {
            return GenericResponse<DestinationDto>.NotFound("Направление не найдено");
        }
        var error = await ValidateAsync(dto, id, ct);
        if (error is not null)
        {
            return error;
        }

        mapper.Map(dto, destination);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Destinations, CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Направление {DestinationId} изменено", id);
        return GenericResponse<DestinationDto>.Ok((await GetByIdAsync(id, ct)).Data!, "Направление изменено");
    }

    /// <summary>ФТ-3.2: направление с турами нельзя удалить — только сделать неактивным.</summary>
    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var destination = await db.Destinations.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (destination is null)
        {
            return GenericResponse.Fail("Направление не найдено", 404);
        }
        if (await db.Tours.AnyAsync(t => t.DestinationId == id, ct))
        {
            return GenericResponse.Fail("Направление с турами нельзя удалить — сделайте его неактивным (IsActive = false)", 409);
        }
        if (await db.Hotels.AnyAsync(h => h.DestinationId == id, ct))
        {
            return GenericResponse.Fail("Сначала удалите отели этого направления", 409);
        }

        db.Destinations.Remove(destination);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Destinations, CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Направление {DestinationId} удалено", id);
        return GenericResponse.Done("Направление удалено");
    }

    private async Task<GenericResponse<DestinationDto>?> ValidateAsync(CreateDestinationDto dto, Guid? exceptId, CancellationToken ct)
    {
        if (!await db.Countries.AnyAsync(c => c.Id == dto.CountryId, ct))
        {
            return GenericResponse<DestinationDto>.Fail("Страна не найдена");
        }
        var name = dto.Name.Trim().ToLower();
        if (await db.Destinations.AnyAsync(d => d.CountryId == dto.CountryId && d.Name.ToLower() == name && d.Id != exceptId, ct))
        {
            return GenericResponse<DestinationDto>.Conflict("Такое направление в этой стране уже есть");
        }
        return null;
    }
}
