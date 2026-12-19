using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Application.Identity;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class PartnerConfiguration : IEntityTypeConfiguration<Partner>
{
    public void Configure(EntityTypeBuilder<Partner> builder)
    {
        builder.ToTable("Partners", t =>
            t.HasCheckConstraint("CK_Partners_CommissionPercent", "\"CommissionPercent\" BETWEEN 0 AND 30"));
        builder.HasKey(p => p.Id);
        builder.Property(p => p.Type).HasConversion<string>().HasMaxLength(20);
        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);
        builder.Property(p => p.CompanyName).HasMaxLength(200).IsRequired();
        builder.Property(p => p.Phone).HasMaxLength(20).IsRequired();
        builder.Property(p => p.CommissionPercent).HasPrecision(5, 2);
        builder.Property(p => p.PayoutDetails).HasMaxLength(500);
        builder.Property(p => p.AvatarUrl).HasMaxLength(500);
        builder.Property(p => p.AboutRu).HasMaxLength(2000);
        builder.Property(p => p.AboutTg).HasMaxLength(2000);
        builder.Property(p => p.AboutEn).HasMaxLength(2000);

        builder.HasIndex(p => p.UserId).IsUnique();
        builder.HasIndex(p => p.Phone).IsUnique();
        builder.HasIndex(p => p.Status);

        builder.HasOne<AppUser>()
            .WithOne()
            .HasForeignKey<Partner>(p => p.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(p => p.Destination)
            .WithMany()
            .HasForeignKey(p => p.DestinationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
