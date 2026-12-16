using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class TourDepartureConfiguration : IEntityTypeConfiguration<TourDeparture>
{
    public void Configure(EntityTypeBuilder<TourDeparture> builder)
    {
        builder.ToTable("TourDepartures", t =>
        {
            t.HasCheckConstraint("CK_TourDepartures_Seats", "\"ReservedSeats\" >= 0 AND \"ReservedSeats\" <= \"TotalSeats\"");
            t.HasCheckConstraint("CK_TourDepartures_TotalSeats", "\"TotalSeats\" > 0");
            t.HasCheckConstraint("CK_TourDepartures_Season", "\"SeasonCoefficient\" BETWEEN 0.80 AND 2.00");
            t.HasCheckConstraint("CK_TourDepartures_Dates", "\"EndDate\" >= \"StartDate\"");
        });
        builder.HasKey(d => d.Id);
        builder.Property(d => d.SeasonCoefficient).HasPrecision(4, 2);
        builder.Property(d => d.Status).HasConversion<string>().HasMaxLength(20);
        builder.Ignore(d => d.FreeSeats);
        builder.HasIndex(d => d.StartDate);

        builder.HasOne(d => d.Tour)
            .WithMany(t => t.Departures)
            .HasForeignKey(d => d.TourId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
