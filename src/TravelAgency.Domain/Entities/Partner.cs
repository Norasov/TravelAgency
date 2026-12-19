using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Партнёр — гид, турфирма или хозяин гостевого дома (12.2). Один-к-одному с пользователем.</summary>
public class Partner
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public PartnerType Type { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    /// <summary>E.164, уникален после нормализации (ФТ-14.8).</summary>
    public string Phone { get; set; } = string.Empty;
    /// <summary>Основной регион.</summary>
    public Guid? DestinationId { get; set; }
    /// <summary>0–30%, по умолчанию Pricing:DefaultCommissionPercent.</summary>
    public decimal CommissionPercent { get; set; }
    public PartnerStatus Status { get; set; } = PartnerStatus.Pending;
    public string? PayoutDetails { get; set; }
    public string? AvatarUrl { get; set; }
    public string? AboutRu { get; set; }
    public string? AboutTg { get; set; }
    public string? AboutEn { get; set; }
    public DateTime CreatedAt { get; set; }

    public Destination? Destination { get; set; }
    public ICollection<Tour> Tours { get; set; } = new List<Tour>();
}
