namespace TravelAgency.Application.Identity;

/// <summary>Собственные claims токена (кроме стандартных NameIdentifier, Name, Email, Role).</summary>
public static class AppClaims
{
    /// <summary>"true" — пользователь не заблокирован (политика ActiveStaffOnly, ФТ-1.9).</summary>
    public const string IsActive = "IsActive";
    /// <summary>Id карточки клиента для роли Client (ФТ-9.2).</summary>
    public const string ClientId = "ClientId";
    /// <summary>Id партнёра для роли Partner (ФТ-11.3).</summary>
    public const string PartnerId = "PartnerId";
    /// <summary>Статус анкеты партнёра: Pending, Approved, Blocked (ФТ-11.7).</summary>
    public const string PartnerStatus = "PartnerStatus";
}

/// <summary>Имена политик авторизации.</summary>
public static class Policies
{
    /// <summary>Claim IsActive = true + роль Admin или Manager (ФТ-1.9).</summary>
    public const string ActiveStaffOnly = "ActiveStaffOnly";
    /// <summary>Роль Partner + claim PartnerStatus = Approved (ФТ-11.7).</summary>
    public const string ApprovedPartnerOnly = "ApprovedPartnerOnly";
    /// <summary>Сотрудник (ActiveStaffOnly) или одобренный партнёр: создание и изменение туров и выездов (12.8).</summary>
    public const string StaffOrApprovedPartner = "StaffOrApprovedPartner";
}
