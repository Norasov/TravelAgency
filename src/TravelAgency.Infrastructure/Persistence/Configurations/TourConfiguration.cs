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
            // 0 ночей — однодневная поездка (12.3).
            t.HasCheckConstraint("CK_Tours_Nights", "\"Nights\" BETWEEN 0 AND 30");
            t.HasCheckConstraint("CK_Tours_MinParticipants", "\"MinParticipants\" >= 0");
            t.HasCheckConstraint("CK_Tours_Coordinates", "(\"Latitude\" IS NULL AND \"Longitude\" IS NULL) OR (\"Latitude\" BETWEEN -90 AND 90 AND \"Longitude\" BETWEEN -180 AND 180)");
        });
        builder.HasKey(t => t.Id);
        builder.Property(t => t.Title).HasMaxLength(150).IsRequired();
        builder.Property(t => t.TitleEn).HasMaxLength(150);
        builder.Property(t => t.TitleTg).HasMaxLength(150);
        builder.Property(t => t.DescriptionEn).HasColumnType("text");
        builder.Property(t => t.DescriptionTg).HasColumnType("text");
        builder.Property(t => t.IncludedEn).HasColumnType("text");
        builder.Property(t => t.IncludedTg).HasColumnType("text");
        builder.Property(t => t.BasePriceCurrency).HasMaxLength(3).IsRequired().HasDefaultValue("TJS");
        builder.HasOne(t => t.Currency).WithMany().HasForeignKey(t => t.BasePriceCurrency).OnDelete(DeleteBehavior.Restrict);
        builder.Property(t => t.TourType).HasConversion<string>().HasMaxLength(20);
        builder.Property(t => t.BasePrice).HasPrecision(12, 2);
        builder.Property(t => t.Description).HasColumnType("text");
        builder.Property(t => t.Included).HasColumnType("text");
        builder.Property(t => t.ImageUrl).HasMaxLength(500);
        builder.Property(t => t.MeetingPoint).HasMaxLength(300);
        builder.Property(t => t.Latitude).HasPrecision(9, 6);
        builder.Property(t => t.Longitude).HasPrecision(9, 6);
        builder.Property(t => t.GuideLanguages).HasMaxLength(50);
        builder.Property(t => t.ModerationStatus).HasConversion<string>().HasMaxLength(20);
        builder.Property(t => t.ModerationComment).HasMaxLength(500);
        builder.HasIndex(t => new { t.ModerationStatus, t.IsActive });

        builder.HasOne(t => t.Destination)
            .WithMany(d => d.Tours)
            .HasForeignKey(t => t.DestinationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(t => t.Hotel)
            .WithMany(h => h.Tours)
            .HasForeignKey(t => t.HotelId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(t => t.Partner)
            .WithMany(p => p.Tours)
            .HasForeignKey(t => t.PartnerId)
            .IsRequired(false)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
