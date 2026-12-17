using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Выплата партнёру за месяц (12.6): Completed-брони и штрафы отменённых броней.</summary>
public class PartnerPayout
{
    public Guid Id { get; set; }
    public Guid PartnerId { get; set; }
    public DateOnly PeriodFrom { get; set; }
    public DateOnly PeriodTo { get; set; }
    public int BookingsCount { get; set; }
    /// <summary>Total Completed-броней + штрафы отменённых.</summary>
    public decimal GrossAmount { get; set; }
    public decimal CommissionAmount { get; set; }
    public decimal PayoutAmount { get; set; }
    public PayoutStatus Status { get; set; } = PayoutStatus.Pending;
    public DateTime CreatedAt { get; set; }
    public DateTime? PaidAt { get; set; }
    /// <summary>Admin, отметивший выплату.</summary>
    public Guid? UserId { get; set; }

    public Partner? Partner { get; set; }
}
