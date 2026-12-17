namespace TravelAgency.Application.Abstractions;

/// <summary>
/// Текущий пользователь — только из JWT (ФТ-1.8, ФТ-9.2). Роль, UserId и ClientId
/// никогда не берутся из тела запроса.
/// </summary>
public interface ICurrentUser
{
    bool IsAuthenticated { get; }
    Guid? UserId { get; }
    bool IsInRole(string role);
    /// <summary>Сотрудник агентства (Admin или Manager).</summary>
    bool IsStaff { get; }

    /// <summary>Карточка клиента из claim ClientId (роль Client), иначе null.</summary>
    Guid? ClientId { get; }

    /// <summary>Id партнёра из claim PartnerId (роль Partner), иначе null.</summary>
    Guid? PartnerId { get; }

    /// <summary>Партнёр со статусом Approved в токене.</summary>
    bool IsApprovedPartner { get; }
}
