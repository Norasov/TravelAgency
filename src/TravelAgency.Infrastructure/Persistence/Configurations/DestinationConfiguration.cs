using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class DestinationConfiguration : IEntityTypeConfiguration<Destination>
{
    public void Configure(EntityTypeBuilder<Destination> builder)
    {
        builder.ToTable("Destinations");
        builder.HasKey(d => d.Id);
        builder.Property(d => d.Name).HasMaxLength(100).IsRequired();
        builder.Property(d => d.NameTg).HasMaxLength(100);
        builder.Property(d => d.NameEn).HasMaxLength(100);
        builder.Property(d => d.Description).HasMaxLength(4000);
        builder.Property(d => d.DescriptionTg).HasMaxLength(4000);
        builder.Property(d => d.DescriptionEn).HasMaxLength(4000);
        builder.Property(d => d.ImageUrl).HasMaxLength(500);
        builder.HasIndex(d => new { d.CountryId, d.Name }).IsUnique();

        builder.HasOne(d => d.Country)
            .WithMany(c => c.Destinations)
            .HasForeignKey(d => d.CountryId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
