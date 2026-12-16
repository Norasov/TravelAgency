namespace TravelAgency.Application.Identity;

/// <summary>Собственные claims токена (кроме стандартных NameIdentifier, Name, Email, Role).</summary>
public static class AppClaims
{
    /// <summary>"true" — пользователь не заблокирован (политика ActiveStaffOnly, ФТ-1.9).</summary>
    public const string IsActive = "IsActive";
    /// <summary>Id карточки клиента для роли Client (ФТ-9.2).</summary>
    public const string ClientId = "ClientId";
}

/// <summary>Имена политик авторизации.</summary>
public static class Policies
{
    /// <summary>Claim IsActive = true + роль Admin или Manager (ФТ-1.9).</summary>
    public const string ActiveStaffOnly = "ActiveStaffOnly";
}
