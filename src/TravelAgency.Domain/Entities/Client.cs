namespace TravelAgency.Domain.Entities;

/// <summary>Клиент — заказчик, который оформляет и оплачивает бронь.</summary>
public class Client
{
    public Guid Id { get; set; }
    public string LastName { get; set; } = string.Empty;
    public string FirstName { get; set; } = string.Empty;
    public string? MiddleName { get; set; }
    public DateOnly BirthDate { get; set; }
    /// <summary>Телефон в формате E.164.</summary>
    public string Phone { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? PassportNumber { get; set; }
    public DateOnly? PassportExpiry { get; set; }
    public string? Notes { get; set; }
    /// <summary>Язык писем: ru или en (ФТ-14.7). Заполняется при регистрации из Accept-Language.</summary>
    public string PreferredLanguage { get; set; } = "ru";
    /// <summary>Валюта ориентировочных цен (ФТ-14.5); пусто — по языку: en → USD, ru → TJS.</summary>
    public string? DisplayCurrency { get; set; }
    /// <summary>Аккаунт в Identity, если клиент зарегистрировался сам.</summary>
    public Guid? UserId { get; set; }
    public DateTime CreatedAt { get; set; }
    public bool IsDeleted { get; set; }

    public ICollection<Booking> Bookings { get; set; } = new List<Booking>();
}
