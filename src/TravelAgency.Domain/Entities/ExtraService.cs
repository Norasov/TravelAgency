using TravelAgency.Domain.Enums;

namespace TravelAgency.Domain.Entities;

/// <summary>Дополнительная услуга (трансфер, страховка, экскурсия).</summary>
public class ExtraService
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public ExtraServicePriceType PriceType { get; set; }
    public decimal Price { get; set; }
    public bool IsActive { get; set; } = true;
}
