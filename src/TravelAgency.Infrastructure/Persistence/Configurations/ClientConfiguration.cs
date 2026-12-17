using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Application.Identity;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class ClientConfiguration : IEntityTypeConfiguration<Client>
{
    public void Configure(EntityTypeBuilder<Client> builder)
    {
        builder.ToTable("Clients");
        builder.HasKey(c => c.Id);
        builder.Property(c => c.LastName).HasMaxLength(100).IsRequired();
        builder.Property(c => c.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(c => c.MiddleName).HasMaxLength(100);
        builder.Property(c => c.Phone).HasMaxLength(20).IsRequired();
        builder.Property(c => c.Email).HasMaxLength(150);
        builder.Property(c => c.PassportNumber).HasMaxLength(20);
        builder.Property(c => c.Notes).HasMaxLength(1000);
        builder.Property(c => c.PreferredLanguage).HasMaxLength(2).IsRequired().HasDefaultValue("ru");
        builder.Property(c => c.DisplayCurrency).HasMaxLength(3);

        builder.HasIndex(c => c.Phone).IsUnique();
        builder.HasIndex(c => c.Email).IsUnique().HasFilter("\"Email\" IS NOT NULL");
        builder.HasIndex(c => c.UserId).IsUnique().HasFilter("\"UserId\" IS NOT NULL");
        builder.HasIndex(c => new { c.LastName, c.FirstName });

        // Один-к-одному, необязательная: AppUser ↔ Client через Client.UserId.
        builder.HasOne<AppUser>()
            .WithOne()
            .HasForeignKey<Client>(c => c.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasQueryFilter(c => !c.IsDeleted);
    }
}
