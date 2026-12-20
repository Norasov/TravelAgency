using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Hotels;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services;

public class HotelService(IAppDbContext db, IMapper mapper, IAppCache cache, ILogger<HotelService> logger) : IHotelService
{
    public async Task<GenericResponse<List<HotelListItemDto>>> GetAllAsync(CancellationToken ct)
    {
        var items = await cache.GetOrCreateAsync(CacheKeys.Hotels, token => db.Hotels.AsNoTracking()
            .OrderBy(h => h.Destination!.Name).ThenBy(h => h.Name)
            .ProjectTo<HotelListItemDto>(mapper.ConfigurationProvider, new { en = Common.AppLanguage.IsEnglish, tg = Common.AppLanguage.IsTajik })
            .ToListAsync(token), ct);
        return GenericResponse<List<HotelListItemDto>>.Ok(items);
    }

    public async Task<GenericResponse<HotelDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.Hotels.AsNoTracking()
            .Where(h => h.Id == id)
            .ProjectTo<HotelDto>(mapper.ConfigurationProvider, new { en = Common.AppLanguage.IsEnglish, tg = Common.AppLanguage.IsTajik })
            .FirstOrDefaultAsync(ct);
        return dto is null ? GenericResponse<HotelDto>.NotFound("Отель не найден") : GenericResponse<HotelDto>.Ok(dto);
    }

    public async Task<GenericResponse<HotelDto>> CreateAsync(CreateHotelDto dto, CancellationToken ct)
    {
        if (!await db.Destinations.AnyAsync(d => d.Id == dto.DestinationId, ct))
        {
            return GenericResponse<HotelDto>.Fail("Направление не найдено");
        }

        var hotel = mapper.Map<Hotel>(dto);
        hotel.Id = Guid.NewGuid();
        db.Hotels.Add(hotel);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Отель {HotelId} создан", hotel.Id);
        return GenericResponse<HotelDto>.Created((await GetByIdAsync(hotel.Id, ct)).Data!, "Отель создан");
    }

    public async Task<GenericResponse<HotelDto>> UpdateAsync(Guid id, UpdateHotelDto dto, CancellationToken ct)
    {
        var hotel = await db.Hotels.FirstOrDefaultAsync(h => h.Id == id, ct);
        if (hotel is null)
        {
            return GenericResponse<HotelDto>.NotFound("Отель не найден");
        }
        if (hotel.DestinationId != dto.DestinationId)
        {
            if (!await db.Destinations.AnyAsync(d => d.Id == dto.DestinationId, ct))
            {
                return GenericResponse<HotelDto>.Fail("Направление не найдено");
            }
            if (await db.Tours.AnyAsync(t => t.HotelId == id, ct))
            {
                return GenericResponse<HotelDto>.Conflict("Нельзя перенести в другое направление отель, у которого есть туры");
            }
        }

        mapper.Map(dto, hotel);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Отель {HotelId} изменён", id);
        return GenericResponse<HotelDto>.Ok((await GetByIdAsync(id, ct)).Data!, "Отель изменён");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var hotel = await db.Hotels.FirstOrDefaultAsync(h => h.Id == id, ct);
        if (hotel is null)
        {
            return GenericResponse.Fail("Отель не найден", 404);
        }
        if (await db.Tours.AnyAsync(t => t.HotelId == id, ct))
        {
            return GenericResponse.Fail("Отель с турами нельзя удалить — сделайте его неактивным", 409);
        }

        db.Hotels.Remove(hotel);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.Hotels);
        cache.RemoveAllTours();

        logger.LogInformation("Отель {HotelId} удалён", id);
        return GenericResponse.Done("Отель удалён");
    }
}
