namespace TravelAgency.Domain.Entities;

/// <summary>Тип номера с коэффициентом цены (Standard 1.00 … Suite 1.60).</summary>
public class RoomType
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public decimal PriceCoefficient { get; set; }
}
