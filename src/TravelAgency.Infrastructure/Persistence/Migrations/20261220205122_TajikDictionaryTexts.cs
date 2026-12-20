using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TravelAgency.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class TajikDictionaryTexts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DescriptionTg",
                table: "Hotels",
                type: "character varying(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameTg",
                table: "Hotels",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DescriptionTg",
                table: "Destinations",
                type: "character varying(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameTg",
                table: "Destinations",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameTg",
                table: "Countries",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DescriptionTg",
                table: "Hotels");

            migrationBuilder.DropColumn(
                name: "NameTg",
                table: "Hotels");

            migrationBuilder.DropColumn(
                name: "DescriptionTg",
                table: "Destinations");

            migrationBuilder.DropColumn(
                name: "NameTg",
                table: "Destinations");

            migrationBuilder.DropColumn(
                name: "NameTg",
                table: "Countries");
        }
    }
}
