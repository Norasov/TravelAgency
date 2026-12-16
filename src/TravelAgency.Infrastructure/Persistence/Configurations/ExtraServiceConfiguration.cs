using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class ExtraServiceConfiguration : IEntityTypeConfiguration<ExtraService>
{
    public void Configure(EntityTypeBuilder<ExtraService> builder)
    {
        builder.ToTable("ExtraServices", t =>
            t.HasCheckConstraint("CK_ExtraServices_Price", "\"Price\" >= 0"));
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Name).HasMaxLength(150).IsRequired();
        builder.Property(e => e.PriceType).HasConversion<string>().HasMaxLength(20);
        builder.Property(e => e.Price).HasPrecision(12, 2);
    }
}
