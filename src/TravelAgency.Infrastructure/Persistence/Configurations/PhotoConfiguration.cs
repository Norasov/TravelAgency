using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class PhotoConfiguration : IEntityTypeConfiguration<Photo>
{
    public void Configure(EntityTypeBuilder<Photo> builder)
    {
        builder.ToTable("Photos");
        builder.HasKey(p => p.Id);
        builder.Property(p => p.OwnerType).HasConversion<string>().HasMaxLength(20);
        builder.Property(p => p.Url).HasMaxLength(500).IsRequired();
        builder.HasIndex(p => new { p.OwnerType, p.OwnerId, p.SortOrder });
    }
}
