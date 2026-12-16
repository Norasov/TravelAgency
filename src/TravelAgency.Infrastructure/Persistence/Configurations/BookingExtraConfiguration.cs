using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

/// <summary>Таблица BookingServices — явная join-сущность Booking ↔ ExtraService.</summary>
public class BookingExtraConfiguration : IEntityTypeConfiguration<BookingExtra>
{
    public void Configure(EntityTypeBuilder<BookingExtra> builder)
    {
        builder.ToTable("BookingServices", t =>
            t.HasCheckConstraint("CK_BookingServices_Quantity", "\"Quantity\" > 0"));
        builder.HasKey(s => s.Id);
        builder.Property(s => s.UnitPrice).HasPrecision(12, 2);
        builder.Property(s => s.Amount).HasPrecision(12, 2);
        builder.HasIndex(s => new { s.BookingId, s.ExtraServiceId }).IsUnique();

        builder.HasOne(s => s.Booking)
            .WithMany(b => b.Services)
            .HasForeignKey(s => s.BookingId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(s => s.ExtraService)
            .WithMany()
            .HasForeignKey(s => s.ExtraServiceId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
