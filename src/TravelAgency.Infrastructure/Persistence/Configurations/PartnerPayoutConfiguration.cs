using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class PartnerPayoutConfiguration : IEntityTypeConfiguration<PartnerPayout>
{
    public void Configure(EntityTypeBuilder<PartnerPayout> builder)
    {
        builder.ToTable("PartnerPayouts", t =>
        {
            t.HasCheckConstraint("CK_PartnerPayouts_Period", "\"PeriodTo\" >= \"PeriodFrom\"");
            t.HasCheckConstraint("CK_PartnerPayouts_Amounts",
                "\"BookingsCount\" >= 0 AND \"GrossAmount\" >= 0 AND \"CommissionAmount\" >= 0 AND \"PayoutAmount\" >= 0");
        });
        builder.HasKey(p => p.Id);
        builder.HasIndex(p => new { p.PartnerId, p.PeriodFrom, p.PeriodTo }).IsUnique();
        builder.Property(p => p.GrossAmount).HasPrecision(12, 2);
        builder.Property(p => p.CommissionAmount).HasPrecision(12, 2);
        builder.Property(p => p.PayoutAmount).HasPrecision(12, 2);
        builder.Property(p => p.Status).HasConversion<string>().HasMaxLength(20);
        builder.HasIndex(p => p.Status);

        builder.HasOne(p => p.Partner)
            .WithMany()
            .HasForeignKey(p => p.PartnerId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
