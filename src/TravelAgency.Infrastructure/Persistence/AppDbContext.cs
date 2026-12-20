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
    public const string GuesthouseBookingNumberSequence = "guesthouse_booking_number_seq";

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
    public DbSet<Guesthouse> Guesthouses => Set<Guesthouse>();
    public DbSet<GuesthouseRoom> GuesthouseRooms => Set<GuesthouseRoom>();
    public DbSet<RoomNight> RoomNights => Set<RoomNight>();
    public DbSet<Currency> Currencies => Set<Currency>();
    public DbSet<PartnerPayout> PartnerPayouts => Set<PartnerPayout>();
    public DbSet<GuesthouseBooking> GuesthouseBookings => Set<GuesthouseBooking>();
    public DbSet<TourRequest> TourRequests => Set<TourRequest>();
    public DbSet<Photo> Photos => Set<Photo>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.HasSequence<long>(BookingNumberSequence).StartsAt(1).IncrementsBy(1);
        modelBuilder.HasSequence<long>(GuesthouseBookingNumberSequence).StartsAt(1).IncrementsBy(1);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }

    public async Task<long> NextBookingNumberAsync(CancellationToken cancellationToken) =>
        await Database
            .SqlQuery<long>($"SELECT nextval('booking_number_seq') AS \"Value\"")
            .SingleAsync(cancellationToken);

    public async Task<long> NextGuesthouseBookingNumberAsync(CancellationToken cancellationToken) =>
        await Database
            .SqlQuery<long>($"SELECT nextval('guesthouse_booking_number_seq') AS \"Value\"")
            .SingleAsync(cancellationToken);

    /// <summary>
    /// ФТ-13.5: недостающие строки RoomNights на ночи [from, to) создаются заранее (BookedCount = BlockedCount = 0),
    /// чтобы резерв шёл только условными UPDATE. ON CONFLICT — параллельная бронь могла создать строку раньше.
    /// </summary>
    public async Task EnsureRoomNightsAsync(Guid roomId, DateOnly from, DateOnly to, CancellationToken cancellationToken) =>
        await Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO "RoomNights" ("Id", "RoomId", "Date", "BookedCount", "BlockedCount")
            SELECT gen_random_uuid(), {roomId}, d::date, 0, 0
            FROM generate_series({from}::date, {to}::date - 1, interval '1 day') AS d
            ON CONFLICT ("RoomId", "Date") DO NOTHING
            """, cancellationToken);
}
