using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TravelAgency.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class PartnersDomesticTours : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Tours_Nights",
                table: "Tours");

            migrationBuilder.AlterColumn<Guid>(
                name: "HotelId",
                table: "Tours",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AddColumn<string>(
                name: "GuideLanguages",
                table: "Tours",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MeetingPoint",
                table: "Tours",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "MinParticipants",
                table: "Tours",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "ModerationComment",
                table: "Tours",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ModerationStatus",
                table: "Tours",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Approved");

            migrationBuilder.AddColumn<Guid>(
                name: "PartnerId",
                table: "Tours",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "CommissionAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "CommissionPercent",
                table: "Bookings",
                type: "numeric(5,2)",
                precision: 5,
                scale: 2,
                nullable: false,
                defaultValue: 100m);

            migrationBuilder.AddColumn<decimal>(
                name: "PartnerAmount",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            // Существующие брони — туры агентства: вся сумма (или штраф отменённой брони) — агентству (12.6).
            migrationBuilder.Sql(
                "UPDATE \"Bookings\" SET \"CommissionAmount\" = CASE WHEN \"Status\" IN ('Cancelled', 'Expired') THEN \"PenaltyAmount\" ELSE \"TotalAmount\" END;");

            migrationBuilder.CreateTable(
                name: "Partners",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CompanyName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    DestinationId = table.Column<Guid>(type: "uuid", nullable: true),
                    CommissionPercent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    PayoutDetails = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Partners", x => x.Id);
                    table.CheckConstraint("CK_Partners_CommissionPercent", "\"CommissionPercent\" BETWEEN 0 AND 30");
                    table.ForeignKey(
                        name: "FK_Partners_AspNetUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Partners_Destinations_DestinationId",
                        column: x => x.DestinationId,
                        principalTable: "Destinations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Tours_ModerationStatus_IsActive",
                table: "Tours",
                columns: new[] { "ModerationStatus", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_Tours_PartnerId",
                table: "Tours",
                column: "PartnerId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Tours_MinParticipants",
                table: "Tours",
                sql: "\"MinParticipants\" >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Tours_Nights",
                table: "Tours",
                sql: "\"Nights\" BETWEEN 0 AND 30");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Bookings_Commission",
                table: "Bookings",
                sql: "\"CommissionPercent\" BETWEEN 0 AND 100");

            migrationBuilder.CreateIndex(
                name: "IX_Partners_DestinationId",
                table: "Partners",
                column: "DestinationId");

            migrationBuilder.CreateIndex(
                name: "IX_Partners_Phone",
                table: "Partners",
                column: "Phone",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Partners_Status",
                table: "Partners",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Partners_UserId",
                table: "Partners",
                column: "UserId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Tours_Partners_PartnerId",
                table: "Tours",
                column: "PartnerId",
                principalTable: "Partners",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Tours_Partners_PartnerId",
                table: "Tours");

            migrationBuilder.DropTable(
                name: "Partners");

            migrationBuilder.DropIndex(
                name: "IX_Tours_ModerationStatus_IsActive",
                table: "Tours");

            migrationBuilder.DropIndex(
                name: "IX_Tours_PartnerId",
                table: "Tours");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Tours_MinParticipants",
                table: "Tours");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Tours_Nights",
                table: "Tours");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Bookings_Commission",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "GuideLanguages",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "MeetingPoint",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "MinParticipants",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "ModerationComment",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "ModerationStatus",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "PartnerId",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "CommissionAmount",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "CommissionPercent",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "PartnerAmount",
                table: "Bookings");

            migrationBuilder.AlterColumn<Guid>(
                name: "HotelId",
                table: "Tours",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_Tours_Nights",
                table: "Tours",
                sql: "\"Nights\" BETWEEN 1 AND 30");
        }
    }
}
