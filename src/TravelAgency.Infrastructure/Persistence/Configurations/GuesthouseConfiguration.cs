using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class GuesthouseConfiguration : IEntityTypeConfiguration<Guesthouse>
{
    public void Configure(EntityTypeBuilder<Guesthouse> builder)
    {
        builder.ToTable("Guesthouses", t =>
            t.HasCheckConstraint("CK_Guesthouses_Coordinates", "(\"Latitude\" IS NULL AND \"Longitude\" IS NULL) OR (\"Latitude\" BETWEEN -90 AND 90 AND \"Longitude\" BETWEEN -180 AND 180)"));
        builder.HasKey(g => g.Id);
        builder.Property(g => g.Name).HasMaxLength(150).IsRequired();
        builder.Property(g => g.NameEn).HasMaxLength(150);
        builder.Property(g => g.NameTg).HasMaxLength(150);
        builder.Property(g => g.Description).HasColumnType("text");
        builder.Property(g => g.DescriptionEn).HasColumnType("text");
        builder.Property(g => g.DescriptionTg).HasColumnType("text");
        builder.Property(g => g.Address).HasMaxLength(300);
        builder.Property(g => g.Latitude).HasPrecision(9, 6);
        builder.Property(g => g.Longitude).HasPrecision(9, 6);
        builder.Property(g => g.Phone).HasMaxLength(20);
        builder.Property(g => g.ImageUrl).HasMaxLength(500);
        builder.Property(g => g.ModerationStatus).HasConversion<string>().HasMaxLength(20);
        builder.Property(g => g.ModerationComment).HasMaxLength(500);
        builder.HasIndex(g => new { g.DestinationId, g.ModerationStatus, g.IsActive });

        builder.HasOne(g => g.Partner)
            .WithMany()
            .HasForeignKey(g => g.PartnerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(g => g.Destination)
            .WithMany()
            .HasForeignKey(g => g.DestinationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class GuesthouseRoomConfiguration : IEntityTypeConfiguration<GuesthouseRoom>
{
    public void Configure(EntityTypeBuilder<GuesthouseRoom> builder)
    {
        builder.ToTable("GuesthouseRooms", t =>
        {
            t.HasCheckConstraint("CK_GuesthouseRooms_Capacity", "\"Capacity\" BETWEEN 1 AND 10");
            t.HasCheckConstraint("CK_GuesthouseRooms_Quantity", "\"Quantity\" >= 1");
            t.HasCheckConstraint("CK_GuesthouseRooms_Price", "\"PricePerNight\" > 0");
        });
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Name).HasMaxLength(100).IsRequired();
        builder.Property(r => r.NameEn).HasMaxLength(100);
        builder.Property(r => r.NameTg).HasMaxLength(100);
        builder.Property(r => r.PricePerNight).HasPrecision(12, 2);

        builder.HasOne(r => r.Guesthouse)
            .WithMany(g => g.Rooms)
            .HasForeignKey(r => r.GuesthouseId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class RoomNightConfiguration : IEntityTypeConfiguration<RoomNight>
{
    public void Configure(EntityTypeBuilder<RoomNight> builder)
    {
        // Booked + Blocked <= Quantity проверяется в атомарном UPDATE (CHECK не может читать другую таблицу), DECISIONS п. 63.
        builder.ToTable("RoomNights", t =>
            t.HasCheckConstraint("CK_RoomNights_Counts", "\"BookedCount\" >= 0 AND \"BlockedCount\" >= 0"));
        builder.HasKey(n => n.Id);
        builder.HasIndex(n => new { n.RoomId, n.Date }).IsUnique();

        builder.HasOne(n => n.Room)
            .WithMany(r => r.Nights)
            .HasForeignKey(n => n.RoomId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class GuesthouseBookingConfiguration : IEntityTypeConfiguration<GuesthouseBooking>
{
    public void Configure(EntityTypeBuilder<GuesthouseBooking> builder)
    {
        builder.ToTable("GuesthouseBookings", t =>
        {
            t.HasCheckConstraint("CK_GuesthouseBookings_Dates", "\"CheckOut\" > \"CheckIn\"");
            t.HasCheckConstraint("CK_GuesthouseBookings_Counts", "\"RoomsCount\" >= 1 AND \"GuestsCount\" >= 1");
            t.HasCheckConstraint("CK_GuesthouseBookings_Paid", "\"PaidAmount\" >= 0 AND \"PaidAmount\" <= \"TotalAmount\"");
            t.HasCheckConstraint("CK_GuesthouseBookings_Commission", "\"CommissionPercent\" BETWEEN 0 AND 100");
        });
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Number).HasMaxLength(20).IsRequired();
        builder.HasIndex(b => b.Number).IsUnique();
        builder.Property(b => b.Status).HasConversion<string>().HasMaxLength(20);
        builder.HasIndex(b => new { b.Status, b.ExpiresAt });
        foreach (var money in new[]
                 {
                     nameof(GuesthouseBooking.PricePerNight), nameof(GuesthouseBooking.DiscountAmount),
                     nameof(GuesthouseBooking.TotalAmount), nameof(GuesthouseBooking.PrepaymentAmount),
                     nameof(GuesthouseBooking.PaidAmount), nameof(GuesthouseBooking.PenaltyAmount),
                     nameof(GuesthouseBooking.CommissionAmount), nameof(GuesthouseBooking.PartnerAmount)
                 })
        {
            builder.Property(money).HasPrecision(12, 2);
        }
        builder.Property(b => b.DiscountPercent).HasPrecision(5, 2);
        builder.Property(b => b.CommissionPercent).HasPrecision(5, 2);
        builder.Property(b => b.CancelReason).HasMaxLength(1000);
        builder.Property(b => b.Comment).HasMaxLength(1000);

        builder.HasOne(b => b.Client)
            .WithMany()
            .HasForeignKey(b => b.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.Room)
            .WithMany()
            .HasForeignKey(b => b.RoomId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<Application.Identity.AppUser>()
            .WithMany()
            .HasForeignKey(b => b.ManagerId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
