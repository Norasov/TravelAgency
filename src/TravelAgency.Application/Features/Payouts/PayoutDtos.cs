using System.ComponentModel.DataAnnotations;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Payouts;

/// <summary>Выплата партнёру за месяц (12.6).</summary>
public class PartnerPayoutDto
{
    public Guid Id { get; set; }
    public Guid PartnerId { get; set; }
    public string PartnerName { get; set; } = string.Empty;
    public DateOnly PeriodFrom { get; set; }
    public DateOnly PeriodTo { get; set; }
    /// <summary>Completed-брони и отменённые брони со штрафом за период.</summary>
    public int BookingsCount { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal CommissionAmount { get; set; }
    /// <summary>К выплате партнёру.</summary>
    public decimal PayoutAmount { get; set; }
    public PayoutStatus Status { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PaidAt { get; set; }
    /// <summary>Реквизиты партнёра — только в списке Admin.</summary>
    public string? PayoutDetails { get; set; }
}

/// <summary>Фильтр выплат (Admin): партнёр, статус, период (месяц попадает, если начинается в диапазоне).</summary>
public class PayoutFilter : PagedFilter
{
    public Guid? PartnerId { get; set; }
    [EnumDataType(typeof(PayoutStatus))] public PayoutStatus? Status { get; set; }
    public DateOnly? DateFrom { get; set; }
    public DateOnly? DateTo { get; set; }
}
