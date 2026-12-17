using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Application.Identity;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class BookingConfiguration : IEntityTypeConfiguration<Booking>
{
    public void Configure(EntityTypeBuilder<Booking> builder)
    {
        builder.ToTable("Bookings", t =>
        {
            t.HasCheckConstraint("CK_Bookings_Adults", "\"AdultsCount\" >= 1");
            t.HasCheckConstraint("CK_Bookings_Children", "\"ChildrenCount\" >= 0 AND \"InfantsCount\" >= 0");
            t.HasCheckConstraint("CK_Bookings_Paid", "\"PaidAmount\" >= 0 AND \"PaidAmount\" <= \"TotalAmount\"");
            t.HasCheckConstraint("CK_Bookings_Commission", "\"CommissionPercent\" BETWEEN 0 AND 100");
            t.HasCheckConstraint("CK_Bookings_ExchangeRate", "\"ExchangeRate\" > 0");
        });
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Number).HasMaxLength(20).IsRequired();
        builder.HasIndex(b => b.Number).IsUnique();
        builder.Property(b => b.Status).HasConversion<string>().HasMaxLength(20);
        builder.HasIndex(b => b.Status);

        foreach (var money in new[]
                 {
                     nameof(Booking.BaseAmount), nameof(Booking.MealAmount), nameof(Booking.ServicesAmount),
                     nameof(Booking.DiscountAmount), nameof(Booking.TotalAmount), nameof(Booking.PrepaymentAmount),
                     nameof(Booking.PaidAmount), nameof(Booking.PenaltyAmount), nameof(Booking.CommissionAmount), nameof(Booking.PartnerAmount),
                     nameof(Booking.BasePriceOriginal)
                 })
        {
            builder.Property(money).HasPrecision(12, 2);
        }
        builder.Property(b => b.DiscountPercent).HasPrecision(5, 2);
        builder.Property(b => b.CommissionPercent).HasPrecision(5, 2);
        // Курс — не денежная сумма: 6 знаков после запятой (1 RUB ≈ 0.12 TJS), DECISIONS п. 73.
        builder.Property(b => b.ExchangeRate).HasPrecision(12, 6).HasDefaultValue(1m);
        builder.Property(b => b.BasePriceCurrency).HasMaxLength(3).IsRequired().HasDefaultValue("TJS");
        builder.Property(b => b.CancelReason).HasMaxLength(1000);
        builder.Property(b => b.Comment).HasMaxLength(1000);
        builder.Ignore(b => b.SeatsCount);

        builder.HasOne(b => b.Client)
            .WithMany(c => c.Bookings)
            .HasForeignKey(b => b.ClientId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.TourDeparture)
            .WithMany(d => d.Bookings)
            .HasForeignKey(b => b.TourDepartureId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.RoomType)
            .WithMany()
            .HasForeignKey(b => b.RoomTypeId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(b => b.MealPlan)
            .WithMany()
            .HasForeignKey(b => b.MealPlanId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<AppUser>()
            .WithMany()
            .HasForeignKey(b => b.ManagerId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
