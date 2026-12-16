using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Common.Filters;

namespace TravelAgency.Application.Features.Users;

public class UserDto
{
    public Guid Id { get; set; }
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public List<string> Roles { get; set; } = [];
}

/// <summary>Создание сотрудника (ФТ-1.5): только Admin. Роль — Admin или Manager.</summary>
public class CreateStaffDto
{
    [Required(ErrorMessage = "Укажите email"), EmailAddress(ErrorMessage = "Неверный формат email"), MaxLength(256)]
    public string Email { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите ФИО"), MaxLength(200)]
    public string FullName { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите пароль"), MaxLength(100)]
    public string Password { get; set; } = string.Empty;
    [Required(ErrorMessage = "Укажите роль: Admin или Manager")]
    public string Role { get; set; } = "Manager";
    [MaxLength(30)] public string? Phone { get; set; }
}

public class UpdateUserStatusDto
{
    /// <summary>false — заблокировать, true — разблокировать.</summary>
    public bool IsActive { get; set; }
}

/// <summary>Список пользователей: поиск по email и ФИО, роль, активность.</summary>
public class UserFilter : PagedFilter
{
    public string? Search { get; set; }
    public string? Role { get; set; }
    public bool? IsActive { get; set; }
}
