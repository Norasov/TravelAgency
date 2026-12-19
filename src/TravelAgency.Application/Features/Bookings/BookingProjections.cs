using System.Linq.Expressions;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Features.Bookings;

public static class BookingProjections
{
    public static readonly Expression<Func<Booking, BookingListItemDto>> ToListItem = b => new BookingListItemDto
    {
        Id = b.Id,
        Number = b.Number,
        ClientId = b.ClientId,
        ClientName = b.Client!.LastName + " " + b.Client.FirstName,
        TourTitle = b.TourDeparture!.Tour!.Title,
        DestinationName = b.TourDeparture.Tour.Destination!.Name,
        StartDate = b.TourDeparture.StartDate,
        EndDate = b.TourDeparture.EndDate,
        TouristsCount = b.AdultsCount + b.ChildrenCount + b.InfantsCount,
        Status = b.Status,
        TotalAmount = b.TotalAmount,
        PaidAmount = b.PaidAmount,
        ExpiresAt = b.ExpiresAt,
        PrepaymentAmount = b.PrepaymentAmount,
        CreatedAt = b.CreatedAt
    };
}
