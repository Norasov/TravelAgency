using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.RoomTypes;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services;

public class RoomTypeService(IAppDbContext db, IMapper mapper, IAppCache cache, ILogger<RoomTypeService> logger) : IRoomTypeService
{
    public async Task<GenericResponse<List<RoomTypeListItemDto>>> GetAllAsync(CancellationToken ct)
    {
        var items = await cache.GetOrCreateAsync(CacheKeys.RoomTypes, token => db.RoomTypes.AsNoTracking()
            .OrderBy(x => x.Name)
            .ProjectTo<RoomTypeListItemDto>(mapper.ConfigurationProvider)
            .ToListAsync(token), ct);
        return GenericResponse<List<RoomTypeListItemDto>>.Ok(items);
    }

    public async Task<GenericResponse<RoomTypeDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.RoomTypes.AsNoTracking()
            .Where(x => x.Id == id)
            .ProjectTo<RoomTypeDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct);
        return dto is null ? GenericResponse<RoomTypeDto>.NotFound("Тип номера не найден") : GenericResponse<RoomTypeDto>.Ok(dto);
    }

    public async Task<GenericResponse<RoomTypeDto>> CreateAsync(CreateRoomTypeDto dto, CancellationToken ct)
    {
        if (await IsDuplicateAsync(dto, null, ct))
        {
            return GenericResponse<RoomTypeDto>.Conflict("Тип номера с таким названием уже есть");
        }

        var entity = mapper.Map<RoomType>(dto);
        entity.Id = Guid.NewGuid();
        db.RoomTypes.Add(entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.RoomTypes);

        logger.LogInformation("RoomType {Id} создан(а)", entity.Id);
        return GenericResponse<RoomTypeDto>.Created(mapper.Map<RoomTypeDto>(entity), "Тип номера создан");
    }

    public async Task<GenericResponse<RoomTypeDto>> UpdateAsync(Guid id, UpdateRoomTypeDto dto, CancellationToken ct)
    {
        var entity = await db.RoomTypes.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null)
        {
            return GenericResponse<RoomTypeDto>.NotFound("Тип номера не найден");
        }
        if (await IsDuplicateAsync(dto, id, ct))
        {
            return GenericResponse<RoomTypeDto>.Conflict("Тип номера с таким названием уже есть");
        }

        mapper.Map(dto, entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.RoomTypes);

        logger.LogInformation("RoomType {Id} изменён(а)", id);
        return GenericResponse<RoomTypeDto>.Ok(mapper.Map<RoomTypeDto>(entity), "Тип номера изменён");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var entity = await db.RoomTypes.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null)
        {
            return GenericResponse.Fail("Тип номера не найден", 404);
        }
        if (await db.Bookings.AnyAsync(b => b.RoomTypeId == id, ct))
        {
            return GenericResponse.Fail("Тип номера используется в бронях — удалить нельзя", 409);
        }

        db.RoomTypes.Remove(entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.RoomTypes);

        logger.LogInformation("RoomType {Id} удалён(а)", id);
        return GenericResponse.Done("Тип номера удалён");
    }

    private Task<bool> IsDuplicateAsync(CreateRoomTypeDto dto, Guid? exceptId, CancellationToken ct)
    {
        var name = dto.Name.Trim().ToLower();
        return db.RoomTypes.AnyAsync(x => x.Name.ToLower() == name && x.Id != exceptId, ct);
    }
}
