using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using TravelAgency.Application.Identity;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Abstractions;

/// <summary>Доступ к базе для сервисов Application. Реализует AppDbContext в Infrastructure.</summary>
public interface IAppDbContext
{
    DbSet<Country> Countries { get; }
    DbSet<Destination> Destinations { get; }
    DbSet<Hotel> Hotels { get; }
    DbSet<RoomType> RoomTypes { get; }
    DbSet<MealPlan> MealPlans { get; }
    DbSet<ExtraService> ExtraServices { get; }
    DbSet<Client> Clients { get; }
    DbSet<Tour> Tours { get; }
    DbSet<TourDeparture> TourDepartures { get; }
    DbSet<Booking> Bookings { get; }
    DbSet<BookingTourist> BookingTourists { get; }
    DbSet<BookingExtra> BookingServices { get; }
    DbSet<Payment> Payments { get; }
    DbSet<BookingStatusHistory> BookingStatusHistory { get; }
    DbSet<Partner> Partners { get; }
    DbSet<Guesthouse> Guesthouses { get; }
    DbSet<GuesthouseRoom> GuesthouseRooms { get; }
    DbSet<RoomNight> RoomNights { get; }
    DbSet<Currency> Currencies { get; }
    DbSet<PartnerPayout> PartnerPayouts { get; }
    DbSet<GuesthouseBooking> GuesthouseBookings { get; }
    DbSet<TourRequest> TourRequests { get; }
    DbSet<Photo> Photos { get; }
    DbSet<AppUser> Users { get; }
    DbSet<IdentityRole<Guid>> Roles { get; }
    DbSet<IdentityUserRole<Guid>> UserRoles { get; }

    DatabaseFacade Database { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);

    /// <summary>Следующее значение счётчика номеров броней (PostgreSQL-последовательность).</summary>
    Task<long> NextBookingNumberAsync(CancellationToken cancellationToken);
    Task<long> NextGuesthouseBookingNumberAsync(CancellationToken cancellationToken);
    /// <summary>Создаёт недостающие строки RoomNights на ночи [from, to) — ФТ-13.5.</summary>
    Task EnsureRoomNightsAsync(Guid roomId, DateOnly from, DateOnly to, CancellationToken cancellationToken);
}
