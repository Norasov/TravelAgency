using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class BookingTouristConfiguration : IEntityTypeConfiguration<BookingTourist>
{
    public void Configure(EntityTypeBuilder<BookingTourist> builder)
    {
        builder.ToTable("BookingTourists");
        builder.HasKey(t => t.Id);
        builder.Property(t => t.LastName).HasMaxLength(100).IsRequired();
        builder.Property(t => t.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(t => t.PassportNumber).HasMaxLength(20);
        builder.Property(t => t.Category).HasConversion<string>().HasMaxLength(10);
        builder.HasIndex(t => t.PassportNumber);

        builder.HasOne(t => t.Booking)
            .WithMany(b => b.Tourists)
            .HasForeignKey(t => t.BookingId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
