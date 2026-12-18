using System.ComponentModel.DataAnnotations;

namespace TravelAgency.Application.Features.Auth;

/// <summary>Регистрация клиента (ФТ-1.1): учётная запись + карточка клиента. Роль не передаётся — всегда Client.</summary>
public class RegisterDto
{
    [Required(ErrorMessage = "Укажите email"), EmailAddress(ErrorMessage = "Неверный формат email"), MaxLength(256)]
    public string Email { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите пароль"), MaxLength(100)]
    public string Password { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите фамилию"), MaxLength(100)]
    public string LastName { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите имя"), MaxLength(100)]
    public string FirstName { get; set; } = string.Empty;
    [MaxLength(100)] public string? MiddleName { get; set; }
    [Required(ErrorMessage = "Укажите дату рождения")]
    public DateOnly BirthDate { get; set; }
    /// <summary>Телефон любой страны; без кода страны считается таджикским (+992).</summary>
    [Required(ErrorMessage = "Укажите телефон"), MaxLength(30)]
    public string Phone { get; set; } = string.Empty;
}

public class LoginDto
{
    [Required(ErrorMessage = "Укажите email"), EmailAddress(ErrorMessage = "Неверный формат email")]
    public string Email { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите пароль")]
    public string Password { get; set; } = string.Empty;
}

public class ForgotPasswordDto
{
    [Required(ErrorMessage = "Укажите email"), EmailAddress(ErrorMessage = "Неверный формат email")]
    public string Email { get; set; } = string.Empty;
}

public class ResetPasswordDto
{
    [Required(ErrorMessage = "Укажите email"), EmailAddress(ErrorMessage = "Неверный формат email")]
    public string Email { get; set; } = string.Empty;
    /// <summary>Токен из ссылки в письме.</summary>
    [Required(ErrorMessage = "Нет токена сброса")]
    public string Token { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите новый пароль"), MaxLength(100)]
    public string NewPassword { get; set; } = string.Empty;
}

/// <summary>Редактирование собственной анкеты. Для клиента используются отдельные части ФИО.</summary>
public class UpdateMyProfileDto
{
    [MaxLength(150)] public string? FullName { get; set; }
    [MaxLength(100)] public string? LastName { get; set; }
    [MaxLength(100)] public string? FirstName { get; set; }
    [MaxLength(100)] public string? MiddleName { get; set; }
    [Required, MaxLength(30)] public string Phone { get; set; } = string.Empty;
    [MaxLength(10)] public string? PreferredLanguage { get; set; }
    [MaxLength(3)] public string? DisplayCurrency { get; set; }
}

public class ChangePasswordDto
{
    [Required] public string CurrentPassword { get; set; } = string.Empty;
    [Required, MaxLength(100)] public string NewPassword { get; set; } = string.Empty;
}

/// <summary>Текущий пользователь и его роли (GET /auth/me).</summary>
public class CurrentUserDto
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? FirstName { get; set; }
    public string? LastName { get; set; }
    public string? MiddleName { get; set; }
    public string? Phone { get; set; }
    public bool IsActive { get; set; }
    public List<string> Roles { get; set; } = [];
    /// <summary>Карточка клиента (для роли Client).</summary>
    public Guid? ClientId { get; set; }
    /// <summary>Анкета партнёра (для роли Partner).</summary>
    public Guid? PartnerId { get; set; }
    public Domain.Enums.PartnerStatus? PartnerStatus { get; set; }
    /// <summary>Язык писем и валюта показа клиента (ФТ-14.5, ФТ-14.7).</summary>
    public string? PreferredLanguage { get; set; }
    public string? DisplayCurrency { get; set; }
}

public class AuthResultDto
{
    public string Token { get; set; } = string.Empty;
    /// <summary>Срок действия токена (UTC).</summary>
    public DateTime ExpiresAt { get; set; }
    public CurrentUserDto User { get; set; } = new();
}
