using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class HotelConfiguration : IEntityTypeConfiguration<Hotel>
{
    public void Configure(EntityTypeBuilder<Hotel> builder)
    {
        builder.ToTable("Hotels", t => t.HasCheckConstraint("CK_Hotels_Stars", "\"Stars\" BETWEEN 1 AND 5"));
        builder.HasKey(h => h.Id);
        builder.Property(h => h.Name).HasMaxLength(150).IsRequired();
        builder.Property(h => h.NameTg).HasMaxLength(150);
        builder.Property(h => h.NameEn).HasMaxLength(150);
        builder.Property(h => h.Address).HasMaxLength(300);
        builder.Property(h => h.Description).HasMaxLength(4000);
        builder.Property(h => h.DescriptionTg).HasMaxLength(4000);
        builder.Property(h => h.DescriptionEn).HasMaxLength(4000);

        builder.HasOne(h => h.Destination)
            .WithMany(d => d.Hotels)
            .HasForeignKey(h => h.DestinationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
