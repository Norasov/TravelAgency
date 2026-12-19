using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Features.Bookings;

namespace TravelAgency.Application.Features.Clients;

public class CreateClientDto
{
    [Required(ErrorMessage = "Укажите фамилию"), MaxLength(100)]
    public string LastName { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите имя"), MaxLength(100)]
    public string FirstName { get; set; } = string.Empty;
    [MaxLength(100)] public string? MiddleName { get; set; }
    [Required(ErrorMessage = "Укажите дату рождения")]
    public DateOnly BirthDate { get; set; }
    /// <summary>Телефон в любом виде: с пробелами, скобками, дефисами. Без кода страны — таджикский.</summary>
    [Required(ErrorMessage = "Укажите телефон"), MaxLength(30)]
    public string Phone { get; set; } = string.Empty;
    [EmailAddress(ErrorMessage = "Неверный email"), MaxLength(150)]
    public string? Email { get; set; }
    [MaxLength(20)] public string? PassportNumber { get; set; }
    public DateOnly? PassportExpiry { get; set; }
    [MaxLength(1000)] public string? Notes { get; set; }
    /// <summary>Язык писем: ru, tg или en. Пусто — без изменений (при создании — ru).</summary>
    [RegularExpression("^(ru|tg|en)$", ErrorMessage = "Язык — ru, tg или en")] public string? PreferredLanguage { get; set; }
    /// <summary>Валюта ориентировочных цен (ФТ-14.5): TJS, USD, RUB, EUR. Пусто — без изменений.</summary>
    [RegularExpression("^[A-Z]{3}$", ErrorMessage = "Валюта — код ISO 4217, например USD")] public string? DisplayCurrency { get; set; }
}

public class UpdateClientDto : CreateClientDto;

/// <summary>Карточка клиента (ФТ-2.3): данные, брони, сумма покупок, число завершённых поездок.</summary>
public class ClientDto
{
    public Guid Id { get; set; }
    public string LastName { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string? MiddleName { get; set; }
    public DateOnly BirthDate { get; set; }
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? PassportNumber { get; set; }
    public DateOnly? PassportExpiry { get; set; }
    public string? Notes { get; set; }
    public string PreferredLanguage { get; set; } = "ru";
    public string? DisplayCurrency { get; set; }
    public bool HasAccount { get; set; }
    public DateTime CreatedAt { get; set; }
    public decimal TotalPurchases { get; set; }
    public int CompletedTrips { get; set; }
    public List<BookingListItemDto> Bookings { get; set; } = [];
}

public class ClientListItemDto
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public DateOnly BirthDate { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Поиск по ФИО, телефону, email (ФТ-2.2). SortBy: name (по умолчанию), createdAt, birthDate.</summary>
public class ClientFilter : PagedFilter
{
    public string? Search { get; set; }
}

/// <summary>Язык писем и валюта показа клиента (PUT /auth/me/preferences, ФТ-14.5, ФТ-14.7).</summary>
public class ClientPreferencesDto
{
    [RegularExpression("^(ru|tg|en)$", ErrorMessage = "Язык — ru, tg или en")]
    public string? PreferredLanguage { get; set; }
    /// <summary>TJS, USD, RUB, EUR. Пусто — по языку: en → USD, ru → TJS.</summary>
    [RegularExpression("^[A-Z]{3}$", ErrorMessage = "Валюта — код ISO 4217, например USD")]
    public string? DisplayCurrency { get; set; }
}
