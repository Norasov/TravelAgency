using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class TourConfiguration : IEntityTypeConfiguration<Tour>
{
    public void Configure(EntityTypeBuilder<Tour> builder)
    {
        builder.ToTable("Tours", t =>
        {
            t.HasCheckConstraint("CK_Tours_BasePrice", "\"BasePrice\" > 0");
            t.HasCheckConstraint("CK_Tours_Nights", "\"Nights\" BETWEEN 1 AND 30");
        });
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Title).HasMaxLength(150).IsRequired();
        builder.Property(t => t.TourType).HasConversion<string>().HasMaxLength(20);
        builder.Property(t => t.BasePrice).HasPrecision(12, 2);
        builder.Property(t => t.Description).HasColumnType("text");
        builder.Property(t => t.Included).HasColumnType("text");
        builder.Property(t => t.ImageUrl).HasMaxLength(500);

        builder.HasOne(t => t.Destination)
            .WithMany(d => d.Tours)
            .HasForeignKey(t => t.DestinationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(t => t.Hotel)
            .WithMany(h => h.Tours)
            .HasForeignKey(t => t.HotelId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
