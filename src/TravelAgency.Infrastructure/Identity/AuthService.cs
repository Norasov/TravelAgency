using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Auth;
using TravelAgency.Application.Features.Clients;
using TravelAgency.Application.Features.Partners;
using TravelAgency.Application.Identity;
using TravelAgency.Application.Options;

namespace TravelAgency.Infrastructure.Identity;

/// <summary>
/// Регистрация, вход и сброс пароля (4.1). Лежит в Infrastructure, потому что SignInManager — часть ASP.NET Core
/// (DECISIONS п. 43). Пароли и токены в лог не пишутся.
/// </summary>
public class AuthService(
    IAppDbContext db,
    UserManager<AppUser> userManager,
    SignInManager<AppUser> signInManager,
    IJwtTokenService tokens,
    IClientService clients,
    IPartnerService partners,
    INotificationService notifications,
    IPhoneNumberService phones,
    ICurrentUser currentUser,
    IDateTimeProvider clock,
    IOptions<AuthOptions> authOptions,
    ILogger<AuthService> logger) : IAuthService
{
    private const string InvalidCredentials = "Неверный email или пароль";

    public async Task<GenericResponse<AuthResultDto>> RegisterAsync(RegisterDto dto, CancellationToken ct)
    {
        var email = dto.Email.Trim().ToLowerInvariant();
        var (client, errors) = await clients.PrepareNewAsync(new CreateClientDto
        {
            LastName = dto.LastName,
            FirstName = dto.FirstName,
            MiddleName = dto.MiddleName,
            BirthDate = dto.BirthDate,
            Phone = dto.Phone,
            Email = email,
            // ФТ-14.7: язык писем — из Accept-Language запроса регистрации.
            PreferredLanguage = AppLanguage.Current
        }, ct);
        if (await userManager.FindByEmailAsync(email) is not null)
        {
            errors.Add("Пользователь с таким email уже зарегистрирован");
            client = null;
        }
        if (client is null)
        {
            return GenericResponse<AuthResultDto>.Fail("Ошибка регистрации", 400, errors.Distinct());
        }

        var user = new AppUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            FullName = $"{client.LastName} {client.FirstName}",
            PhoneNumber = client.Phone,
            IsActive = true,
            CreatedAt = clock.UtcNow
        };

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var created = await userManager.CreateAsync(user, dto.Password);
        if (!created.Succeeded)
        {
            return GenericResponse<AuthResultDto>.Fail("Ошибка регистрации", 400, IdentityErrors.Translate(created.Errors));
        }
        var role = await userManager.AddToRoleAsync(user, Roles.Client);
        if (!role.Succeeded)
        {
            return GenericResponse<AuthResultDto>.Fail("Ошибка регистрации", 400, IdentityErrors.Translate(role.Errors));
        }

        client.UserId = user.Id;
        db.Clients.Add(client);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Зарегистрирован клиент {UserId}, карточка {ClientId}", user.Id, client.Id);
        return GenericResponse<AuthResultDto>.Created(await IssueAsync(user, ct), "Регистрация прошла успешно");
    }

    /// <summary>
    /// ФТ-11.1: пользователь с ролью Partner + анкета Partners со статусом Pending в одной транзакции.
    /// Admin получает письмо о новой заявке. Возвращает JWT: Pending-партнёр может заполнять профиль.
    /// </summary>
    public async Task<GenericResponse<AuthResultDto>> RegisterPartnerAsync(RegisterPartnerDto dto, CancellationToken ct)
    {
        var email = dto.Email.Trim().ToLowerInvariant();
        var (partner, errors) = await partners.PrepareNewAsync(dto, ct);
        if (await userManager.FindByEmailAsync(email) is not null)
        {
            errors.Add("Пользователь с таким email уже зарегистрирован");
            partner = null;
        }
        if (partner is null)
        {
            return GenericResponse<AuthResultDto>.Fail("Ошибка регистрации", 400, errors.Distinct());
        }

        var user = new AppUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            FullName = dto.FullName.Trim(),
            PhoneNumber = partner.Phone,
            IsActive = true,
            CreatedAt = clock.UtcNow
        };

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var created = await userManager.CreateAsync(user, dto.Password);
        if (!created.Succeeded)
        {
            return GenericResponse<AuthResultDto>.Fail("Ошибка регистрации", 400, IdentityErrors.Translate(created.Errors));
        }
        var role = await userManager.AddToRoleAsync(user, Roles.Partner);
        if (!role.Succeeded)
        {
            return GenericResponse<AuthResultDto>.Fail("Ошибка регистрации", 400, IdentityErrors.Translate(role.Errors));
        }

        partner.UserId = user.Id;
        db.Partners.Add(partner);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Зарегистрирован партнёр {PartnerId} ({Type}), пользователь {UserId}", partner.Id, partner.Type, user.Id);
        var admins = await (from ur in db.UserRoles
                            join r in db.Roles on ur.RoleId equals r.Id
                            join u in db.Users on ur.UserId equals u.Id
                            where r.Name == Roles.Admin && u.IsActive
                            select u.Email).ToListAsync(ct);
        foreach (var adminEmail in admins)
        {
            await notifications.SendAsync(adminEmail, "Новая заявка партнёра",
                $"Зарегистрирован партнёр «{partner.CompanyName}» ({partner.Type}). Анкета ждёт одобрения: PATCH /api/v1/partners/{partner.Id}/status.", ct);
        }
        return GenericResponse<AuthResultDto>.Created(await IssueAsync(user, ct), "Заявка партнёра принята и ждёт одобрения");
    }

    public async Task<GenericResponse<AuthResultDto>> LoginAsync(LoginDto dto, CancellationToken ct)
    {
        var user = await userManager.FindByEmailAsync(dto.Email.Trim());
        if (user is null)
        {
            logger.LogWarning("Неудачный вход: пользователь не найден");
            return GenericResponse<AuthResultDto>.Fail(InvalidCredentials, 401);
        }

        var result = await signInManager.CheckPasswordSignInAsync(user, dto.Password, lockoutOnFailure: true);
        if (result.IsLockedOut)
        {
            logger.LogWarning("Вход пользователя {UserId} заблокирован после неудачных попыток", user.Id);
            return GenericResponse<AuthResultDto>.Fail("Слишком много неудачных попыток. Попробуйте через 15 минут", 401);
        }
        if (!result.Succeeded)
        {
            logger.LogWarning("Неудачный вход пользователя {UserId}: неверный пароль", user.Id);
            return GenericResponse<AuthResultDto>.Fail(InvalidCredentials, 401);
        }
        if (!user.IsActive)
        {
            logger.LogWarning("Вход заблокированного пользователя {UserId}", user.Id);
            return GenericResponse<AuthResultDto>.Fail("Учётная запись заблокирована администратором", 403);
        }

        logger.LogInformation("Пользователь {UserId} вошёл в систему", user.Id);
        return GenericResponse<AuthResultDto>.Ok(await IssueAsync(user, ct), "Вход выполнен");
    }

    /// <summary>Ответ всегда одинаковый — нельзя узнать, есть ли такой email (ФТ-1.6).</summary>
    public async Task<GenericResponse> ForgotPasswordAsync(ForgotPasswordDto dto, CancellationToken ct)
    {
        const string message = "Если такой email зарегистрирован, на него отправлено письмо со ссылкой для сброса пароля";
        var user = await userManager.FindByEmailAsync(dto.Email.Trim());
        if (user is { IsActive: true, Email: not null })
        {
            var token = await userManager.GeneratePasswordResetTokenAsync(user);
            var encoded = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
            var link = QueryHelpers.AddQueryString(authOptions.Value.ResetPasswordUrl,
                new Dictionary<string, string?> { ["email"] = user.Email, ["token"] = encoded });
            // ФТ-14.7: клиенту — на языке аккаунта; сотруднику и партнёру — на русском.
            var language = await db.Clients.Where(c => c.UserId == user.Id).Select(c => c.PreferredLanguage).FirstOrDefaultAsync(ct)
                           ?? AppLanguage.Russian;
            await notifications.PasswordResetAsync(user.Email, link, ct, language);
            logger.LogInformation("Запрошен сброс пароля пользователя {UserId}", user.Id);
        }
        return GenericResponse.Done(message);
    }

    public async Task<GenericResponse> ResetPasswordAsync(ResetPasswordDto dto, CancellationToken ct)
    {
        const string invalid = "Неверный или просроченный токен сброса пароля";
        var user = await userManager.FindByEmailAsync(dto.Email.Trim());
        if (user is null)
        {
            return GenericResponse.Fail(invalid);
        }

        string token;
        try
        {
            token = Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(dto.Token));
        }
        catch (FormatException)
        {
            return GenericResponse.Fail(invalid);
        }

        var result = await userManager.ResetPasswordAsync(user, token, dto.NewPassword);
        if (!result.Succeeded)
        {
            var errors = IdentityErrors.Translate(result.Errors);
            return GenericResponse.Fail(errors.Contains(invalid) ? invalid : "Пароль не изменён", 400, errors);
        }

        // Сбрасываем блокировку после неудачных попыток, старые токены перестают работать.
        await userManager.ResetAccessFailedCountAsync(user);
        await userManager.SetLockoutEndDateAsync(user, null);
        logger.LogInformation("Пароль пользователя {UserId} сброшен", user.Id);
        return GenericResponse.Done("Пароль изменён. Войдите с новым паролем");
    }

    public async Task<GenericResponse<CurrentUserDto>> GetMeAsync(CancellationToken ct)
    {
        if (currentUser.UserId is not { } id || await userManager.FindByIdAsync(id.ToString()) is not { } user)
        {
            return GenericResponse<CurrentUserDto>.Fail("Требуется вход", 401);
        }
        return GenericResponse<CurrentUserDto>.Ok(await ToDtoAsync(user, await userManager.GetRolesAsync(user), ct));
    }

    public async Task<GenericResponse<CurrentUserDto>> UpdateMeAsync(UpdateMyProfileDto dto, CancellationToken ct)
    {
        if (currentUser.UserId is not { } id || await userManager.FindByIdAsync(id.ToString()) is not { IsActive: true } user)
            return GenericResponse<CurrentUserDto>.Fail("Требуется вход", 401);

        var roles = await userManager.GetRolesAsync(user);
        var isClient = roles.Contains(Roles.Client);
        var isPartner = roles.Contains(Roles.Partner);
        if (!isClient && !isPartner)
            return GenericResponse<CurrentUserDto>.Forbidden();

        var phone = phones.Normalize(dto.Phone);
        if (!phone.IsValid)
            return GenericResponse<CurrentUserDto>.Fail("Неверный телефон", 400, [phone.Error!]);

        var client = isClient ? await db.Clients.FirstOrDefaultAsync(c => c.UserId == id, ct) : null;
        var partner = isPartner ? await db.Partners.FirstOrDefaultAsync(p => p.UserId == id, ct) : null;
        if (isClient && client is null || isPartner && partner is null)
            return GenericResponse<CurrentUserDto>.NotFound("Анкета не найдена");

        var clientFullName = string.Empty;
        if (client is not null)
        {
            if (string.IsNullOrWhiteSpace(dto.FirstName) || string.IsNullOrWhiteSpace(dto.LastName))
                return GenericResponse<CurrentUserDto>.Fail("Укажите имя и фамилию");
            clientFullName = string.Join(' ', new[] { dto.LastName, dto.FirstName, dto.MiddleName }
                .Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x!.Trim()));
            if (clientFullName.Length > 150)
                return GenericResponse<CurrentUserDto>.Fail("ФИО не должно быть длиннее 150 символов");
            if (await db.Clients.IgnoreQueryFilters().AnyAsync(c => c.Phone == phone.E164 && c.Id != client.Id, ct))
                return GenericResponse<CurrentUserDto>.Conflict("Клиент с таким телефоном уже есть");
            if (dto.PreferredLanguage is not ("ru" or "tg" or "en"))
                return GenericResponse<CurrentUserDto>.Fail("Язык писем должен быть ru, tg или en");
            if (dto.DisplayCurrency is not null &&
                (!CurrencyPolicy.IsSelectable(dto.DisplayCurrency) || !await db.Currencies.AnyAsync(c => c.Code == dto.DisplayCurrency, ct)))
                return GenericResponse<CurrentUserDto>.Fail("Валюта показа не найдена");
        }
        if (partner is not null)
        {
            if (string.IsNullOrWhiteSpace(dto.FullName))
                return GenericResponse<CurrentUserDto>.Fail("Укажите ФИО");
            if (await db.Partners.AnyAsync(p => p.Phone == phone.E164 && p.Id != partner.Id, ct))
                return GenericResponse<CurrentUserDto>.Conflict("Партнёр с таким телефоном уже есть");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (client is not null)
        {
            client.LastName = dto.LastName!.Trim();
            client.FirstName = dto.FirstName!.Trim();
            client.MiddleName = string.IsNullOrWhiteSpace(dto.MiddleName) ? null : dto.MiddleName.Trim();
            client.Phone = phone.E164!;
            client.PreferredLanguage = dto.PreferredLanguage!;
            client.DisplayCurrency = dto.DisplayCurrency;
            user.FullName = clientFullName;
        }
        if (partner is not null)
        {
            partner.Phone = phone.E164!;
            user.FullName = dto.FullName!.Trim();
        }
        user.PhoneNumber = phone.E164;
        var updated = await userManager.UpdateAsync(user);
        if (!updated.Succeeded)
            return GenericResponse<CurrentUserDto>.Fail("Профиль не сохранён", 400, IdentityErrors.Translate(updated.Errors));
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        logger.LogInformation("Пользователь {UserId} обновил профиль", id);
        return GenericResponse<CurrentUserDto>.Ok(await ToDtoAsync(user, roles, ct), "Профиль сохранён");
    }

    public async Task<GenericResponse> ChangePasswordAsync(ChangePasswordDto dto, CancellationToken ct)
    {
        if (currentUser.UserId is not { } id || await userManager.FindByIdAsync(id.ToString()) is not { IsActive: true } user)
            return GenericResponse.Fail("Требуется вход", 401);
        var changed = await userManager.ChangePasswordAsync(user, dto.CurrentPassword, dto.NewPassword);
        if (!changed.Succeeded)
            return GenericResponse.Fail("Пароль не изменён", 400, IdentityErrors.Translate(changed.Errors));
        logger.LogInformation("Пользователь {UserId} изменил пароль", id);
        return GenericResponse.Done("Пароль изменён");
    }

    private async Task<AuthResultDto> IssueAsync(AppUser user, CancellationToken ct)
    {
        var roles = await userManager.GetRolesAsync(user);
        var dto = await ToDtoAsync(user, roles, ct);
        var extra = new List<Claim>();
        if (dto.ClientId is { } clientId)
        {
            extra.Add(new Claim(AppClaims.ClientId, clientId.ToString()));
        }
        if (dto.PartnerId is { } partnerId)
        {
            extra.Add(new Claim(AppClaims.PartnerId, partnerId.ToString()));
            extra.Add(new Claim(AppClaims.PartnerStatus, dto.PartnerStatus.ToString()!));
        }
        var token = tokens.CreateToken(user, roles, extra);
        return new AuthResultDto { Token = token.Token, ExpiresAt = token.ExpiresAt, User = dto };
    }

    private async Task<CurrentUserDto> ToDtoAsync(AppUser user, IEnumerable<string> roles, CancellationToken ct)
    {
        var list = roles.ToList();
        var client = list.Contains(Roles.Client)
            ? await db.Clients.AsNoTracking().Where(c => c.UserId == user.Id)
                .Select(c => new { c.Id, c.FirstName, c.LastName, c.MiddleName, c.Phone, c.PreferredLanguage, c.DisplayCurrency }).FirstOrDefaultAsync(ct)
            : null;
        Guid? clientId = client?.Id;
        var partner = list.Contains(Roles.Partner)
            ? await db.Partners.AsNoTracking().Where(p => p.UserId == user.Id).Select(p => new { p.Id, p.Status, p.Phone }).FirstOrDefaultAsync(ct)
            : null;
        return new CurrentUserDto
        {
            Id = user.Id,
            Email = user.Email ?? string.Empty,
            FullName = user.FullName,
            FirstName = client?.FirstName,
            LastName = client?.LastName,
            MiddleName = client?.MiddleName,
            Phone = client?.Phone ?? partner?.Phone ?? user.PhoneNumber,
            IsActive = user.IsActive,
            Roles = list,
            ClientId = clientId,
            PartnerId = partner?.Id,
            PartnerStatus = partner?.Status,
            PreferredLanguage = client?.PreferredLanguage,
            DisplayCurrency = client?.DisplayCurrency
        };
    }
}
