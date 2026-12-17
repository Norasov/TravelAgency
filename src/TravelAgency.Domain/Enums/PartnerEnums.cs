namespace TravelAgency.Domain.Enums;

/// <summary>Тип партнёра (12.3).</summary>
public enum PartnerType
{
    Guide,
    TourOperator,
    GuesthouseOwner
}

/// <summary>Анкета партнёра: Pending → Approved → Blocked (12.2).</summary>
public enum PartnerStatus
{
    Pending,
    Approved,
    Blocked
}

/// <summary>Модерация тура или гостевого дома партнёра (ФТ-11.4).</summary>
public enum ModerationStatus
{
    Pending,
    Approved,
    Rejected
}

/// <summary>Статус выплаты партнёру (12.6).</summary>
public enum PayoutStatus
{
    Pending,
    Paid
}
