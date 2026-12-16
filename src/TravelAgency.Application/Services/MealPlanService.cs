using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.MealPlans;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services;

public class MealPlanService(IAppDbContext db, IMapper mapper, IAppCache cache, ILogger<MealPlanService> logger) : IMealPlanService
{
    public async Task<GenericResponse<List<MealPlanListItemDto>>> GetAllAsync(CancellationToken ct)
    {
        var items = await cache.GetOrCreateAsync(CacheKeys.MealPlans, token => db.MealPlans.AsNoTracking()
            .OrderBy(x => x.Code)
            .ProjectTo<MealPlanListItemDto>(mapper.ConfigurationProvider)
            .ToListAsync(token), ct);
        return GenericResponse<List<MealPlanListItemDto>>.Ok(items);
    }

    public async Task<GenericResponse<MealPlanDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.MealPlans.AsNoTracking()
            .Where(x => x.Id == id)
            .ProjectTo<MealPlanDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct);
        return dto is null ? GenericResponse<MealPlanDto>.NotFound("Тип питания не найден") : GenericResponse<MealPlanDto>.Ok(dto);
    }

    public async Task<GenericResponse<MealPlanDto>> CreateAsync(CreateMealPlanDto dto, CancellationToken ct)
    {
        if (await IsDuplicateAsync(dto, null, ct))
        {
            return GenericResponse<MealPlanDto>.Conflict("Тип питания с таким кодом уже есть");
        }

        var entity = mapper.Map<MealPlan>(dto);
        entity.Id = Guid.NewGuid();
        db.MealPlans.Add(entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.MealPlans);

        logger.LogInformation("MealPlan {Id} создан(а)", entity.Id);
        return GenericResponse<MealPlanDto>.Created(mapper.Map<MealPlanDto>(entity), "Тип питания создан");
    }

    public async Task<GenericResponse<MealPlanDto>> UpdateAsync(Guid id, UpdateMealPlanDto dto, CancellationToken ct)
    {
        var entity = await db.MealPlans.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null)
        {
            return GenericResponse<MealPlanDto>.NotFound("Тип питания не найден");
        }
        if (await IsDuplicateAsync(dto, id, ct))
        {
            return GenericResponse<MealPlanDto>.Conflict("Тип питания с таким кодом уже есть");
        }

        mapper.Map(dto, entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.MealPlans);

        logger.LogInformation("MealPlan {Id} изменён(а)", id);
        return GenericResponse<MealPlanDto>.Ok(mapper.Map<MealPlanDto>(entity), "Тип питания изменён");
    }

    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var entity = await db.MealPlans.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (entity is null)
        {
            return GenericResponse.Fail("Тип питания не найден", 404);
        }
        if (await db.Bookings.AnyAsync(b => b.MealPlanId == id, ct))
        {
            return GenericResponse.Fail("Тип питания используется в бронях — удалить нельзя", 409);
        }

        db.MealPlans.Remove(entity);
        await db.SaveChangesAsync(ct);
        cache.Remove(CacheKeys.MealPlans);

        logger.LogInformation("MealPlan {Id} удалён(а)", id);
        return GenericResponse.Done("Тип питания удалён");
    }

    private Task<bool> IsDuplicateAsync(CreateMealPlanDto dto, Guid? exceptId, CancellationToken ct)
    {
        return db.MealPlans.AnyAsync(x => x.Code == dto.Code && x.Id != exceptId, ct);
    }
}
