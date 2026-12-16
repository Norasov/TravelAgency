using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class RoomTypeConfiguration : IEntityTypeConfiguration<RoomType>
{
    public void Configure(EntityTypeBuilder<RoomType> builder)
    {
        builder.ToTable("RoomTypes", t =>
            t.HasCheckConstraint("CK_RoomTypes_PriceCoefficient", "\"PriceCoefficient\" BETWEEN 1.00 AND 3.00"));
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Name).HasMaxLength(50).IsRequired();
        builder.Property(r => r.PriceCoefficient).HasPrecision(4, 2);
        builder.HasIndex(r => r.Name).IsUnique();
    }
}
