using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Bookings;

public class BookingListItemDto
{
    public Guid Id { get; set; }
    public string Number { get; set; } = string.Empty;
    public Guid ClientId { get; set; }
    public string ClientName { get; set; } = string.Empty;
    public string TourTitle { get; set; } = string.Empty;
    public string DestinationName { get; set; } = string.Empty;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public int TouristsCount { get; set; }
    public BookingStatus Status { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public DateTime ExpiresAt { get; set; }
    public decimal PrepaymentAmount { get; set; }
    public DateTime CreatedAt { get; set; }
}
