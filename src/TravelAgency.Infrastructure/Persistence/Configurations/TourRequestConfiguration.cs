using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class TourRequestConfiguration : IEntityTypeConfiguration<TourRequest>
{
    public void Configure(EntityTypeBuilder<TourRequest> builder)
    {
        builder.ToTable("TourRequests");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Name).HasMaxLength(100).IsRequired();
        builder.Property(r => r.Phone).HasMaxLength(20).IsRequired();
        builder.Property(r => r.Wishes).HasMaxLength(2000);
        builder.Property(r => r.Language).HasMaxLength(2).IsRequired();
        builder.Property(r => r.Status).HasMaxLength(20).IsRequired();
        builder.HasIndex(r => new { r.Status, r.CreatedAt });
    }
}
