using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.ExtraServices;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services;

public class ExtraServiceService(IAppDbContext db, IMapper mapper, IAppCache cache, ILogger<ExtraServiceService> logger) : IExtraServiceService
{
    public async Task<GenericResponse<List<ExtraServiceListItemDto>>> GetAllAsync(CancellationToken ct)
    {
        var items = await cache.GetOrCreateAsync(CacheKeys.ExtraServices, token => db.ExtraServices.AsNoTracking()
            .OrderBy(x => x.Name)
            .ProjectTo<ExtraServiceListItemDto>(mapper.ConfigurationProvider)
            .ToListAsync(token), ct);
        return GenericResponse<List<ExtraServiceListItemDto>>.Ok(items);
    }

    public async Task<GenericResponse<ExtraServiceDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.ExtraServices.AsNoTracking()
            .Where(x => x.Id == id)
            .ProjectTo<ExtraServiceDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct);
        return dto is null ? GenericResponse<ExtraServiceDto>.NotFound("Услуга не найдена") : GenericResponse<ExtraServiceDto>.Ok(dto);
    }

    public async Task<GenericResponse<ExtraServiceDto>> CreateAsync(CreateExtraServiceDto dto, CancellationToken ct)
    {
        if (await IsDuplicateAsync(dto, null, ct))
        {
            return GenericResponse<ExtraServiceDto>.Conflict("Услуга с таким названием уже есть");
        }

        var entity = mapper.Map<ExtraService>(dto);
        entity.Id = Guid.NewGuid();
        db.ExtraServices.Add(entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.ExtraServices);

        logger.LogInformation("ExtraService {Id} создан(а)", entity.Id);
        return GenericResponse<ExtraServiceDto>.Created(mapper.Map<ExtraServiceDto>(entity), "Услуга создана");
    }

    public async Task<GenericResponse<ExtraServiceDto>> UpdateAsync(Guid id, UpdateExtraServiceDto dto, CancellationToken ct)
    {
        var entity = await db.ExtraServices.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null)
        {
            return GenericResponse<ExtraServiceDto>.NotFound("Услуга не найдена");
        }
        if (await IsDuplicateAsync(dto, id, ct))
        {
            return GenericResponse<ExtraServiceDto>.Conflict("Услуга с таким названием уже есть");
        }

        mapper.Map(dto, entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.ExtraServices);

        logger.LogInformation("ExtraService {Id} изменён(а)", id);
        return GenericResponse<ExtraServiceDto>.Ok(mapper.Map<ExtraServiceDto>(entity), "Услуга изменена");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var entity = await db.ExtraServices.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null)
        {
            return GenericResponse.Fail("Услуга не найдена", 404);
        }
        if (await db.BookingServices.AnyAsync(s => s.ExtraServiceId == id, ct))
        {
            return GenericResponse.Fail("Услуга используется в бронях — сделайте её неактивной (IsActive = false)", 409);
        }

        db.ExtraServices.Remove(entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.ExtraServices);

        logger.LogInformation("ExtraService {Id} удалён(а)", id);
        return GenericResponse.Done("Услуга удалена");
    }

    private Task<bool> IsDuplicateAsync(CreateExtraServiceDto dto, Guid? exceptId, CancellationToken ct)
    {
        var name = dto.Name.Trim().ToLower();
        return db.ExtraServices.AnyAsync(x => x.Name.ToLower() == name && x.Id != exceptId, ct);
    }
}
