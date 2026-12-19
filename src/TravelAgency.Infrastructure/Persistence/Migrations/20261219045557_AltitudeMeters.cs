using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TravelAgency.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AltitudeMeters : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "AltitudeMeters",
                table: "Guesthouses",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "AltitudeMeters",
                table: "Destinations",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AltitudeMeters",
                table: "Guesthouses");

            migrationBuilder.DropColumn(
                name: "AltitudeMeters",
                table: "Destinations");
        }
    }
}
