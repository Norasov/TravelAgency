using Microsoft.AspNetCore.Identity;

namespace TravelAgency.Application.Identity;

/// <summary>Ошибки Identity на русском для поля errors (ФТ-1.1).</summary>
public static class IdentityErrors
{
    public static List<string> Translate(IEnumerable<IdentityError> errors) => errors.Select(e => e.Code switch
    {
        "DuplicateUserName" or "DuplicateEmail" => "Пользователь с таким email уже зарегистрирован",
        "InvalidEmail" => "Неверный формат email",
        "PasswordTooShort" => "Пароль должен быть не короче 8 символов",
        "PasswordRequiresDigit" => "Пароль должен содержать хотя бы одну цифру",
        "InvalidToken" => "Неверный или просроченный токен сброса пароля",
        "UserLockoutNotEnabled" => "Блокировка для пользователя не включена",
        _ => e.Description
    }).Distinct().ToList();
}
