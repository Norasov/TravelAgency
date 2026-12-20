using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Countries;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services;

public class CountryService(IAppDbContext db, IMapper mapper, IAppCache cache, ILogger<CountryService> logger) : ICountryService
{
    public async Task<GenericResponse<List<CountryListItemDto>>> GetAllAsync(CancellationToken ct)
    {
        var items = await cache.GetOrCreateAsync(CacheKeys.Countries, token => db.Countries.AsNoTracking()
            .OrderBy(c => c.Name)
            .ProjectTo<CountryListItemDto>(mapper.ConfigurationProvider, new { en = Common.AppLanguage.IsEnglish, tg = Common.AppLanguage.IsTajik })
            .ToListAsync(token), ct);
        return GenericResponse<List<CountryListItemDto>>.Ok(items);
    }

    public async Task<GenericResponse<CountryDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.Countries.AsNoTracking()
            .Where(c => c.Id == id)
            .ProjectTo<CountryDto>(mapper.ConfigurationProvider, new { en = Common.AppLanguage.IsEnglish, tg = Common.AppLanguage.IsTajik })
            .FirstOrDefaultAsync(ct);
        return dto is null ? GenericResponse<CountryDto>.NotFound("Страна не найдена") : GenericResponse<CountryDto>.Ok(dto);
    }

    public async Task<GenericResponse<CountryDto>> CreateAsync(CreateCountryDto dto, CancellationToken ct)
    {
        if (await NameTakenAsync(dto.Name, null, ct))
        {
            return GenericResponse<CountryDto>.Conflict("Страна с таким названием уже есть");
        }

        var country = mapper.Map<Country>(dto);
        country.Id = Guid.NewGuid();
        db.Countries.Add(country);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Countries, CacheKeys.Destinations, CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Страна {CountryId} создана", country.Id);
        return GenericResponse<CountryDto>.Created(mapper.Map<CountryDto>(country), "Страна создана");
    }

    public async Task<GenericResponse<CountryDto>> UpdateAsync(Guid id, UpdateCountryDto dto, CancellationToken ct)
    {
        var country = await db.Countries.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (country is null)
        {
            return GenericResponse<CountryDto>.NotFound("Страна не найдена");
        }
        if (await NameTakenAsync(dto.Name, id, ct))
        {
            return GenericResponse<CountryDto>.Conflict("Страна с таким названием уже есть");
        }

        mapper.Map(dto, country);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Countries, CacheKeys.Destinations, CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Страна {CountryId} изменена", id);
        return GenericResponse<CountryDto>.Ok(mapper.Map<CountryDto>(country), "Страна изменена");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var country = await db.Countries.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (country is null)
        {
            return GenericResponse.Fail("Страна не найдена", 404);
        }
        if (await db.Destinations.AnyAsync(d => d.CountryId == id, ct))
        {
            return GenericResponse.Fail("Нельзя удалить страну, у которой есть направления", 409);
        }

        db.Countries.Remove(country);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Countries, CacheKeys.Destinations, CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Страна {CountryId} удалена", id);
        return GenericResponse.Done("Страна удалена");
    }

    private Task<bool> NameTakenAsync(string name, Guid? exceptId, CancellationToken ct)
    {
        var normalized = name.Trim().ToLower();
        return db.Countries.AnyAsync(c => c.Name.ToLower() == normalized && c.Id != exceptId, ct);
    }
}
