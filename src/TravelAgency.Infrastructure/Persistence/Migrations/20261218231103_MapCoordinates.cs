using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TravelAgency.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class MapCoordinates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "Latitude",
                table: "Tours",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Longitude",
                table: "Tours",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Latitude",
                table: "Guesthouses",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Longitude",
                table: "Guesthouses",
                type: "numeric(9,6)",
                precision: 9,
                scale: 6,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_Tours_Coordinates",
                table: "Tours",
                sql: "(\"Latitude\" IS NULL AND \"Longitude\" IS NULL) OR (\"Latitude\" BETWEEN -90 AND 90 AND \"Longitude\" BETWEEN -180 AND 180)");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Guesthouses_Coordinates",
                table: "Guesthouses",
                sql: "(\"Latitude\" IS NULL AND \"Longitude\" IS NULL) OR (\"Latitude\" BETWEEN -90 AND 90 AND \"Longitude\" BETWEEN -180 AND 180)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Tours_Coordinates",
                table: "Tours");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Guesthouses_Coordinates",
                table: "Guesthouses");

            migrationBuilder.DropColumn(
                name: "Latitude",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "Longitude",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "Latitude",
                table: "Guesthouses");

            migrationBuilder.DropColumn(
                name: "Longitude",
                table: "Guesthouses");
        }
    }
}
