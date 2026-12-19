using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TravelAgency.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class TajikTourStayTexts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DescriptionTg",
                table: "Tours",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IncludedTg",
                table: "Tours",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TitleTg",
                table: "Tours",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DescriptionTg",
                table: "Guesthouses",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameTg",
                table: "Guesthouses",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameTg",
                table: "GuesthouseRooms",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DescriptionTg",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "IncludedTg",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "TitleTg",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "DescriptionTg",
                table: "Guesthouses");

            migrationBuilder.DropColumn(
                name: "NameTg",
                table: "Guesthouses");

            migrationBuilder.DropColumn(
                name: "NameTg",
                table: "GuesthouseRooms");
        }
    }
}
