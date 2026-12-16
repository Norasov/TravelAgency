using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Identity;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options), IAppDbContext
{
    public const string BookingNumberSequence = "booking_number_seq";

    public DbSet<Country> Countries => Set<Country>();
    public DbSet<Destination> Destinations => Set<Destination>();
    public DbSet<Hotel> Hotels => Set<Hotel>();
    public DbSet<RoomType> RoomTypes => Set<RoomType>();
    public DbSet<MealPlan> MealPlans => Set<MealPlan>();
    public DbSet<ExtraService> ExtraServices => Set<ExtraService>();
    public DbSet<Client> Clients => Set<Client>();
    public DbSet<Tour> Tours => Set<Tour>();
    public DbSet<TourDeparture> TourDepartures => Set<TourDeparture>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<BookingTourist> BookingTourists => Set<BookingTourist>();
    public DbSet<BookingExtra> BookingServices => Set<BookingExtra>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<BookingStatusHistory> BookingStatusHistory => Set<BookingStatusHistory>();
    public DbSet<Partner> Partners => Set<Partner>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasSequence<long>(BookingNumberSequence).StartsAt(1).IncrementsBy(1);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }

    public async Task<long> NextBookingNumberAsync(CancellationToken cancellationToken) =>
        await Database
            .SqlQuery<long>($"SELECT nextval('booking_number_seq') AS \"Value\"")
            .SingleAsync(cancellationToken);
}
