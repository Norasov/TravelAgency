using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Users;
using TravelAgency.Application.Identity;

namespace TravelAgency.Application.Services;

/// <summary>Сотрудники и блокировка пользователей (ФТ-1.5): только Admin.</summary>
public class UserService(
    IAppDbContext db,
    UserManager<AppUser> userManager,
    ICurrentUser currentUser,
    IPhoneNumberService phones,
    IDateTimeProvider clock,
    ILogger<UserService> logger) : IUserService
{
    private static readonly string[] StaffRoles = [Roles.Admin, Roles.Manager];

    public async Task<PagedResponse<UserDto>> GetListAsync(UserFilter filter, CancellationToken ct)
    {
        var search = filter.Search?.Trim().ToLower();
        var query = db.Users.AsNoTracking()
            .WhereIf(!string.IsNullOrEmpty(search), u => u.Email!.ToLower().Contains(search!) || u.FullName.ToLower().Contains(search!))
            .WhereIf(filter.IsActive.HasValue, u => u.IsActive == filter.IsActive)
            .WhereIf(!string.IsNullOrWhiteSpace(filter.Role),
                u => db.UserRoles.Any(ur => ur.UserId == u.Id && db.Roles.Any(r => r.Id == ur.RoleId && r.Name == filter.Role)));

        var total = await query.CountAsync(ct);
        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "email" => query.OrderByDir(u => u.Email, filter.SortDesc),
            "createdat" => query.OrderByDir(u => u.CreatedAt, filter.SortDesc),
            _ => query.OrderByDir(u => u.FullName, filter.SortDesc)
        };
        var items = await ordered.ThenBy(u => u.Id).Page(filter)
            .Select(u => new UserDto
            {
                Id = u.Id,
                Email = u.Email!,
                FullName = u.FullName,
                PhoneNumber = u.PhoneNumber,
                IsActive = u.IsActive,
                CreatedAt = u.CreatedAt,
                Roles = (from ur in db.UserRoles
                         join r in db.Roles on ur.RoleId equals r.Id
                         where ur.UserId == u.Id
                         select r.Name!).ToList()
            })
            .ToListAsync(ct);
        return PagedResponse<UserDto>.Create(items, total, filter);
    }

    public async Task<GenericResponse<UserDto>> CreateStaffAsync(CreateStaffDto dto, CancellationToken ct)
    {
        var role = StaffRoles.FirstOrDefault(r => string.Equals(r, dto.Role?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (role is null)
        {
            return GenericResponse<UserDto>.Fail("Роль сотрудника — Admin или Manager");
        }

        string? phone = null;
        if (!string.IsNullOrWhiteSpace(dto.Phone))
        {
            var check = phones.Normalize(dto.Phone);
            if (!check.IsValid)
            {
                return GenericResponse<UserDto>.Fail(check.Error!);
            }
            phone = check.E164;
        }

        var user = new AppUser
        {
            Id = Guid.NewGuid(),
            UserName = dto.Email.Trim().ToLowerInvariant(),
            Email = dto.Email.Trim().ToLowerInvariant(),
            FullName = dto.FullName.Trim(),
            PhoneNumber = phone,
            IsActive = true,
            CreatedAt = clock.UtcNow
        };

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var created = await userManager.CreateAsync(user, dto.Password);
        if (!created.Succeeded)
        {
            return GenericResponse<UserDto>.Fail("Не удалось создать сотрудника", 400, IdentityErrors.Translate(created.Errors));
        }
        var added = await userManager.AddToRoleAsync(user, role);
        if (!added.Succeeded)
        {
            return GenericResponse<UserDto>.Fail("Не удалось назначить роль", 400, IdentityErrors.Translate(added.Errors));
        }
        await transaction.CommitAsync(ct);

        logger.LogInformation("Сотрудник {UserId} создан с ролью {Role}", user.Id, role);
        return GenericResponse<UserDto>.Created(ToDto(user, [role]), "Сотрудник создан");
    }

    public async Task<GenericResponse<UserDto>> SetStatusAsync(Guid id, UpdateUserStatusDto dto, CancellationToken ct)
    {
        if (id == currentUser.UserId && !dto.IsActive)
        {
            return GenericResponse<UserDto>.Conflict("Нельзя заблокировать самого себя");
        }

        var user = await userManager.FindByIdAsync(id.ToString());
        if (user is null)
        {
            return GenericResponse<UserDto>.NotFound("Пользователь не найден");
        }

        user.IsActive = dto.IsActive;
        var result = await userManager.UpdateAsync(user);
        if (!result.Succeeded)
        {
            return GenericResponse<UserDto>.Fail("Не удалось изменить статус", 400, IdentityErrors.Translate(result.Errors));
        }
        // Новый SecurityStamp: уже выданные токены перестают приниматься (проверка при каждом запросе).
        await userManager.UpdateSecurityStampAsync(user);

        logger.LogInformation("Пользователь {UserId}: IsActive = {IsActive}", user.Id, user.IsActive);
        var roles = await userManager.GetRolesAsync(user);
        return GenericResponse<UserDto>.Ok(ToDto(user, roles), dto.IsActive ? "Пользователь разблокирован" : "Пользователь заблокирован");
    }

    private static UserDto ToDto(AppUser user, IEnumerable<string> roles) => new()
    {
        Id = user.Id,
        Email = user.Email!,
        FullName = user.FullName,
        PhoneNumber = user.PhoneNumber,
        IsActive = user.IsActive,
        CreatedAt = user.CreatedAt,
        Roles = roles.ToList()
    };
}
