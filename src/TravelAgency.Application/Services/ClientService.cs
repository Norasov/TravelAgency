using AutoMapper;
using AutoMapper.QueryableExtensions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Clients;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

public class ClientService(
    IAppDbContext db,
    IMapper mapper,
    IPhoneNumberService phones,
    IDateTimeProvider clock,
    ICurrentUser currentUser,
    ILogger<ClientService> logger) : IClientService
{
    private static readonly BookingStatus[] ActiveStatuses = [BookingStatus.New, BookingStatus.Confirmed, BookingStatus.Paid];
    private const int AdultAge = 18;

    /// <summary>ФТ-2.2: поиск по ФИО, телефону, email; сортировка; пагинация.</summary>
    public async Task<PagedResponse<ClientListItemDto>> GetListAsync(ClientFilter filter, CancellationToken ct)
    {
        var query = db.Clients.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var term = filter.Search.Trim().ToLower();
            var digits = new string(filter.Search.Where(char.IsDigit).ToArray());

            query = query.Where(c =>
                c.LastName.ToLower().Contains(term) ||
                c.FirstName.ToLower().Contains(term) ||
                (c.MiddleName != null && c.MiddleName.ToLower().Contains(term)) ||
                (c.Email != null && c.Email.Contains(term)) ||
                (digits.Length >= 3 && c.Phone.Contains(digits)));
        }

        var total = await query.CountAsync(ct);

        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "createdat" => query.OrderByDir(c => c.CreatedAt, filter.SortDesc),
            "birthdate" => query.OrderByDir(c => c.BirthDate, filter.SortDesc),
            _ => filter.SortDesc
                ? query.OrderByDescending(c => c.LastName).ThenByDescending(c => c.FirstName)
                : query.OrderBy(c => c.LastName).ThenBy(c => c.FirstName)
        };

        var items = await ordered.Page(filter)
            .ProjectTo<ClientListItemDto>(mapper.ConfigurationProvider)
            .ToListAsync(ct);
        items.ForEach(i => i.Phone = phones.Format(i.Phone));

        return PagedResponse<ClientListItemDto>.Create(items, total, filter);
    }

    /// <summary>ФТ-2.3: карточка клиента — данные, брони, сумма покупок, число завершённых поездок.</summary>
    public async Task<GenericResponse<ClientDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.Clients.AsNoTracking()
            .Where(c => c.Id == id)
            .ProjectTo<ClientDto>(mapper.ConfigurationProvider)
            .FirstOrDefaultAsync(ct);
        if (dto is null)
        {
            return GenericResponse<ClientDto>.NotFound("Клиент не найден");
        }

        dto.Phone = phones.Format(dto.Phone);

        var stats = await db.Bookings.AsNoTracking()
            .Where(b => b.ClientId == id)
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Purchases = g.Where(b => b.Status == BookingStatus.Paid || b.Status == BookingStatus.Completed).Sum(b => b.TotalAmount),
                Completed = g.Count(b => b.Status == BookingStatus.Completed)
            })
            .FirstOrDefaultAsync(ct);
        dto.TotalPurchases = stats?.Purchases ?? 0;
        dto.CompletedTrips = stats?.Completed ?? 0;

        dto.Bookings = await db.Bookings.AsNoTracking()
            .Where(b => b.ClientId == id)
            .OrderByDescending(b => b.CreatedAt)
            .Take(PagedFilter.DefaultPageSize)
            .Select(BookingProjections.ToListItem)
            .ToListAsync(ct);

        return GenericResponse<ClientDto>.Ok(dto);
    }

    public async Task<PagedResponse<BookingListItemDto>> GetBookingsAsync(Guid clientId, PagedFilter filter, CancellationToken ct)
    {
        var query = db.Bookings.AsNoTracking().Where(b => b.ClientId == clientId);
        var total = await query.CountAsync(ct);
        var items = await query.OrderByDescending(b => b.CreatedAt)
            .Page(filter)
            .Select(BookingProjections.ToListItem)
            .ToListAsync(ct);
        return PagedResponse<BookingListItemDto>.Create(items, total, filter);
    }

    public async Task<GenericResponse<ClientDto>> CreateAsync(CreateClientDto dto, CancellationToken ct)
    {
        var (client, errors) = await PrepareNewAsync(dto, ct);
        if (client is null)
        {
            return GenericResponse<ClientDto>.Fail("Ошибка валидации", 400, errors);
        }

        db.Clients.Add(client);
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Клиент {ClientId} создан", client.Id);
        return GenericResponse<ClientDto>.Created((await GetByIdAsync(client.Id, ct)).Data!, "Клиент создан");
    }

    public async Task<GenericResponse<ClientDto>> UpdateAsync(Guid id, UpdateClientDto dto, CancellationToken ct)
    {
        var client = await db.Clients.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (client is null)
        {
            return GenericResponse<ClientDto>.NotFound("Клиент не найден");
        }

        var (phone, errors) = await ValidateAsync(dto, id, ct);
        if (errors.Count > 0)
        {
            return GenericResponse<ClientDto>.Fail("Ошибка валидации", 400, errors);
        }

        mapper.Map(dto, client);
        client.Phone = phone!;
        client.Email = NormalizeEmail(dto.Email);
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Клиент {ClientId} изменён", id);
        return GenericResponse<ClientDto>.Ok((await GetByIdAsync(id, ct)).Data!, "Клиент изменён");
    }

    /// <summary>Мягкое удаление. ФТ-2.5: клиента с активными бронями (New, Confirmed, Paid) удалить нельзя.</summary>
    public async Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct)
    {
        var client = await db.Clients.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (client is null)
        {
            return GenericResponse.Fail("Клиент не найден", 404);
        }
        if (await db.Bookings.AnyAsync(b => b.ClientId == id && ActiveStatuses.Contains(b.Status), ct))
        {
            return GenericResponse.Fail("У клиента есть активные брони (New, Confirmed, Paid) — удалить нельзя", 409);
        }

        client.IsDeleted = true;
        await db.SaveChangesAsync(ct);

        logger.LogInformation("Клиент {ClientId} удалён (мягко)", id);
        return GenericResponse.Done("Клиент удалён");
    }

    public async Task<(Client? Client, List<string> Errors)> PrepareNewAsync(CreateClientDto dto, CancellationToken ct)
    {
        var (phone, errors) = await ValidateAsync(dto, null, ct);
        if (errors.Count > 0)
        {
            return (null, errors);
        }

        var client = mapper.Map<Client>(dto);
        client.Id = Guid.NewGuid();
        client.Phone = phone!;
        client.Email = NormalizeEmail(dto.Email);
        client.CreatedAt = clock.UtcNow;
        return (client, errors);
    }

    /// <summary>
    /// Проверки клиента: телефон (ФТ-14.8), возраст 18+, срок паспорта, уникальность телефона и email (ФТ-2.4).
    /// Уникальность проверяется и среди мягко удалённых: на них действует тот же уникальный индекс.
    /// </summary>
    private async Task<(string? Phone, List<string> Errors)> ValidateAsync(CreateClientDto dto, Guid? exceptId, CancellationToken ct)
    {
        var errors = new List<string>();

        var phone = phones.Normalize(dto.Phone);
        if (!phone.IsValid)
        {
            errors.Add(phone.Error!);
        }

        if (dto.BirthDate > clock.Today.AddYears(-AdultAge))
        {
            errors.Add("Клиенту должно быть не меньше 18 лет");
        }

        if (dto.PassportExpiry is not null && dto.PassportExpiry <= clock.Today)
        {
            errors.Add("Срок действия паспорта истёк");
        }

        if (dto.DisplayCurrency is { } currency &&
            (!CurrencyPolicy.IsSelectable(currency) || !await db.Currencies.AnyAsync(c => c.Code == currency, ct)))
        {
            errors.Add($"Валюта {currency} не найдена: доступны валюты из GET /currencies");
        }

        if (phone.IsValid && await db.Clients.IgnoreQueryFilters()
                .AnyAsync(c => c.Phone == phone.E164 && c.Id != exceptId, ct))
        {
            errors.Add("Клиент с таким телефоном уже есть");
        }

        var email = NormalizeEmail(dto.Email);
        if (email is not null && await db.Clients.IgnoreQueryFilters()
                .AnyAsync(c => c.Email == email && c.Id != exceptId, ct))
        {
            errors.Add("Клиент с таким email уже есть");
        }

        return (phone.E164, errors);
    }

    /// <summary>Клиент меняет язык писем и валюту показа у своей карточки: ClientId — только из токена.</summary>
    public async Task<GenericResponse<ClientPreferencesDto>> UpdatePreferencesAsync(ClientPreferencesDto dto, CancellationToken ct)
    {
        if (currentUser.ClientId is not { } clientId)
        {
            return GenericResponse<ClientPreferencesDto>.Fail("Настройки есть только у клиента", 403);
        }
        var client = await db.Clients.FirstOrDefaultAsync(c => c.Id == clientId && c.UserId == currentUser.UserId, ct);
        if (client is null)
        {
            return GenericResponse<ClientPreferencesDto>.NotFound("Клиент не найден");
        }
        if (dto.DisplayCurrency is { } currency &&
            (!CurrencyPolicy.IsSelectable(currency) || !await db.Currencies.AnyAsync(c => c.Code == currency, ct)))
        {
            return GenericResponse<ClientPreferencesDto>.Fail($"Валюта {currency} не найдена: доступны валюты из GET /currencies");
        }
        if (dto.PreferredLanguage is not null)
        {
            client.PreferredLanguage = AppLanguage.Normalize(dto.PreferredLanguage);
        }
        if (dto.DisplayCurrency is not null)
        {
            client.DisplayCurrency = dto.DisplayCurrency;
        }
        await db.SaveChangesAsync(ct);
        logger.LogInformation("Клиент {ClientId}: язык {Language}, валюта показа {Currency}", clientId, client.PreferredLanguage,
            client.DisplayCurrency ?? "по языку");
        return GenericResponse<ClientPreferencesDto>.Ok(
            new ClientPreferencesDto { PreferredLanguage = client.PreferredLanguage, DisplayCurrency = client.DisplayCurrency }, "Настройки сохранены");
    }

    private static string? NormalizeEmail(string? email) =>
        string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
}
