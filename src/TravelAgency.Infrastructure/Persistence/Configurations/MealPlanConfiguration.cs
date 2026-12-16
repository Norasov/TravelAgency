using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class MealPlanConfiguration : IEntityTypeConfiguration<MealPlan>
{
    public void Configure(EntityTypeBuilder<MealPlan> builder)
    {
        builder.ToTable("MealPlans", t =>
            t.HasCheckConstraint("CK_MealPlans_PricePerNight", "\"PricePerNight\" >= 0"));
        builder.HasKey(m => m.Id);
        builder.Property(m => m.Code).HasMaxLength(2).IsRequired();
        builder.Property(m => m.Name).HasMaxLength(50).IsRequired();
        builder.Property(m => m.PricePerNight).HasPrecision(12, 2);
        builder.HasIndex(m => m.Code).IsUnique();
    }
}
