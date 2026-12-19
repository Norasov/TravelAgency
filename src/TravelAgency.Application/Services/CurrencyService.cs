using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Currencies;
using TravelAgency.Application.Identity;
using TravelAgency.Application.Options;

namespace TravelAgency.Application.Services;

/// <summary>
/// Курсы валют (ФТ-14.5, ФТ-14.6): список из кэша, обновление курса Admin, ориентировочные цены и
/// предупреждение о старом курсе. Оплаты принимаются только в сомони (ФТ-14.4) — здесь только показ.
/// </summary>
public class CurrencyService(
    IAppDbContext db,
    IAppCache cache,
    IMemoryCache memory,
    ICurrentUser currentUser,
    IDateTimeProvider clock,
    INotificationService notifications,
    IOptions<LocalizationOptions> localization,
    IOptions<CurrencyOptions> currencyOptions,
    ILogger<CurrencyService> logger) : ICurrencyService
{
    private readonly LocalizationOptions _localization = localization.Value;
    private readonly int _maxAgeHours = currencyOptions.Value.MaxRateAgeHours;

    public async Task<GenericResponse<List<CurrencyDto>>> GetAllAsync(CancellationToken ct) =>
        GenericResponse<List<CurrencyDto>>.Ok(await LoadAsync(ct));

    public async Task<GenericResponse<CurrencyDto>> UpdateRateAsync(string code, UpdateRateDto dto, CancellationToken ct)
    {
        var normalized = code.Trim().ToUpperInvariant();
        if (!CurrencyPolicy.IsSelectable(normalized))
        {
            return GenericResponse<CurrencyDto>.NotFound("Валюта не найдена");
        }
        if (normalized == _localization.BaseCurrency)
        {
            return GenericResponse<CurrencyDto>.Fail($"Курс {normalized} к самому себе всегда 1");
        }
        var now = clock.UtcNow;
        var userId = currentUser.UserId;
        var rate = dto.RateToTjs;
        var updated = await db.Currencies
            .Where(c => c.Code == normalized)
            .ExecuteUpdateAsync(s => s
                .SetProperty(c => c.RateToTjs, rate)
                .SetProperty(c => c.UpdatedAt, now)
                .SetProperty(c => c.UpdatedBy, userId), ct);
        if (updated == 0)
        {
            return GenericResponse<CurrencyDto>.NotFound("Валюта не найдена");
        }
        cache.Remove(CacheKeys.Currencies);
        logger.LogInformation("Курс {Currency} обновлён: {Rate} сомони за 1 единицу", normalized, rate);
        var result = (await LoadAsync(ct)).First(c => c.Code == normalized);
        return GenericResponse<CurrencyDto>.Ok(result, "Курс обновлён");
    }

    public async Task<ApproxPricer> GetPricerAsync(CancellationToken ct)
    {
        var all = await LoadAsync(ct);
        var shown = _localization.EffectiveDisplayCurrencies
            .Select(code => all.FirstOrDefault(c => c.Code == code))
            .Where(c => c is not null)
            .Select(c => (c!.Code, c.RateToTjs))
            .ToList();

        // Валюта показа: DisplayCurrency из профиля клиента, иначе по языку — en → USD, ru → TJS (ФТ-14.5).
        string? preferred = null;
        if (currentUser.ClientId is { } clientId)
        {
            preferred = await db.Clients.Where(c => c.Id == clientId).Select(c => c.DisplayCurrency).FirstOrDefaultAsync(ct);
        }
        if (!CurrencyPolicy.IsSelectable(preferred))
        {
            preferred = AppLanguage.IsEnglish ? "USD" : _localization.BaseCurrency;
        }
        return new ApproxPricer(shown, preferred);
    }

    public async Task WarnIfStaleAsync(string code, DateTime updatedAt, CancellationToken ct)
    {
        if (code == _localization.BaseCurrency || updatedAt >= clock.UtcNow.AddHours(-_maxAgeHours))
        {
            return;
        }
        logger.LogWarning("Курс {Currency} не обновлялся с {UpdatedAt:u} (больше {Hours} ч) — расчёт идёт по последнему курсу",
            code, updatedAt, _maxAgeHours);

        // Письмо Admin — не чаще раза в сутки на валюту, чтобы каждый расчёт цены не порождал письмо.
        var key = $"stale-rate-alert:{code}";
        if (memory.TryGetValue(key, out _))
        {
            return;
        }
        memory.Set(key, true, TimeSpan.FromHours(24));
        var admins = await (from ur in db.UserRoles
                            join r in db.Roles on ur.RoleId equals r.Id
                            join u in db.Users on ur.UserId equals u.Id
                            where r.Name == Roles.Admin && u.IsActive
                            select u.Email).ToListAsync(ct);
        foreach (var email in admins)
        {
            await notifications.SendAsync(email, $"Курс {code} устарел",
                $"Курс {code} к сомони не обновлялся с {updatedAt:dd.MM.yyyy HH:mm} (UTC). Цены туров в {code} считаются по последнему курсу. " +
                $"Обновите его: PUT /api/v1/currencies/{code}/rate.", ct);
        }
    }

    private async Task<List<CurrencyDto>> LoadAsync(CancellationToken ct)
    {
        var en = AppLanguage.IsEnglish;
        var baseCurrency = _localization.BaseCurrency;
        var cached = await cache.GetOrCreateAsync(CacheKeys.Currencies, token => db.Currencies.AsNoTracking()
            .OrderBy(c => c.Code == baseCurrency ? 0 : 1).ThenBy(c => c.Code)
            .Select(c => new CurrencyDto
            {
                Code = c.Code,
                Name = en && c.NameEn != null ? c.NameEn : c.Name,
                Symbol = c.Symbol,
                RateToTjs = c.RateToTjs,
                UpdatedAt = c.UpdatedAt
            })
            .ToListAsync(token), ct);

        // IsStale зависит от текущего времени — считается после кэша, на копиях (кэш не меняется).
        var staleBefore = clock.UtcNow.AddHours(-_maxAgeHours);
        return cached.Where(c => CurrencyPolicy.IsSelectable(c.Code)).Select(c => new CurrencyDto
        {
            Code = c.Code, Name = c.Name, Symbol = c.Symbol, RateToTjs = c.RateToTjs, UpdatedAt = c.UpdatedAt,
            IsStale = c.Code != baseCurrency && c.UpdatedAt < staleBefore
        }).ToList();
    }
}
