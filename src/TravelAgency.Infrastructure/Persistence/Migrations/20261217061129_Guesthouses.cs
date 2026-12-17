using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TravelAgency.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class Guesthouses : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateSequence(
                name: "guesthouse_booking_number_seq");

            migrationBuilder.AlterColumn<Guid>(
                name: "BookingId",
                table: "Payments",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AddColumn<Guid>(
                name: "GuesthouseBookingId",
                table: "Payments",
                type: "uuid",
                nullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "BookingId",
                table: "BookingStatusHistory",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AddColumn<Guid>(
                name: "GuesthouseBookingId",
                table: "BookingStatusHistory",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "Guesthouses",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PartnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    DestinationId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    NameEn = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    Description = table.Column<string>(type: "text", nullable: true),
                    DescriptionEn = table.Column<string>(type: "text", nullable: true),
                    Address = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    Phone = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    ImageUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    BreakfastIncluded = table.Column<bool>(type: "boolean", nullable: false),
                    ModerationStatus = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ModerationComment = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Guesthouses", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Guesthouses_Destinations_DestinationId",
                        column: x => x.DestinationId,
                        principalTable: "Destinations",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Guesthouses_Partners_PartnerId",
                        column: x => x.PartnerId,
                        principalTable: "Partners",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "GuesthouseRooms",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    GuesthouseId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    NameEn = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    Capacity = table.Column<int>(type: "integer", nullable: false),
                    Quantity = table.Column<int>(type: "integer", nullable: false),
                    PricePerNight = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GuesthouseRooms", x => x.Id);
                    table.CheckConstraint("CK_GuesthouseRooms_Capacity", "\"Capacity\" BETWEEN 1 AND 10");
                    table.CheckConstraint("CK_GuesthouseRooms_Price", "\"PricePerNight\" > 0");
                    table.CheckConstraint("CK_GuesthouseRooms_Quantity", "\"Quantity\" >= 1");
                    table.ForeignKey(
                        name: "FK_GuesthouseRooms_Guesthouses_GuesthouseId",
                        column: x => x.GuesthouseId,
                        principalTable: "Guesthouses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "GuesthouseBookings",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Number = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ClientId = table.Column<Guid>(type: "uuid", nullable: false),
                    RoomId = table.Column<Guid>(type: "uuid", nullable: false),
                    ManagerId = table.Column<Guid>(type: "uuid", nullable: true),
                    CheckIn = table.Column<DateOnly>(type: "date", nullable: false),
                    CheckOut = table.Column<DateOnly>(type: "date", nullable: false),
                    Nights = table.Column<int>(type: "integer", nullable: false),
                    RoomsCount = table.Column<int>(type: "integer", nullable: false),
                    GuestsCount = table.Column<int>(type: "integer", nullable: false),
                    PricePerNight = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    DiscountPercent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    DiscountAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    TotalAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    PrepaymentAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    PaidAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    PenaltyAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    CommissionPercent = table.Column<decimal>(type: "numeric(5,2)", precision: 5, scale: 2, nullable: false),
                    CommissionAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    PartnerAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ExpiresAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ConfirmedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CancelledAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CancelReason = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    Comment = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GuesthouseBookings", x => x.Id);
                    table.CheckConstraint("CK_GuesthouseBookings_Commission", "\"CommissionPercent\" BETWEEN 0 AND 100");
                    table.CheckConstraint("CK_GuesthouseBookings_Counts", "\"RoomsCount\" >= 1 AND \"GuestsCount\" >= 1");
                    table.CheckConstraint("CK_GuesthouseBookings_Dates", "\"CheckOut\" > \"CheckIn\"");
                    table.CheckConstraint("CK_GuesthouseBookings_Paid", "\"PaidAmount\" >= 0 AND \"PaidAmount\" <= \"TotalAmount\"");
                    table.ForeignKey(
                        name: "FK_GuesthouseBookings_AspNetUsers_ManagerId",
                        column: x => x.ManagerId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_GuesthouseBookings_Clients_ClientId",
                        column: x => x.ClientId,
                        principalTable: "Clients",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_GuesthouseBookings_GuesthouseRooms_RoomId",
                        column: x => x.RoomId,
                        principalTable: "GuesthouseRooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "RoomNights",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RoomId = table.Column<Guid>(type: "uuid", nullable: false),
                    Date = table.Column<DateOnly>(type: "date", nullable: false),
                    BookedCount = table.Column<int>(type: "integer", nullable: false),
                    BlockedCount = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RoomNights", x => x.Id);
                    table.CheckConstraint("CK_RoomNights_Counts", "\"BookedCount\" >= 0 AND \"BlockedCount\" >= 0");
                    table.ForeignKey(
                        name: "FK_RoomNights_GuesthouseRooms_RoomId",
                        column: x => x.RoomId,
                        principalTable: "GuesthouseRooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Payments_GuesthouseBookingId",
                table: "Payments",
                column: "GuesthouseBookingId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Payments_Target",
                table: "Payments",
                sql: "num_nonnulls(\"BookingId\", \"GuesthouseBookingId\") = 1");

            migrationBuilder.CreateIndex(
                name: "IX_BookingStatusHistory_GuesthouseBookingId",
                table: "BookingStatusHistory",
                column: "GuesthouseBookingId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_BookingStatusHistory_Target",
                table: "BookingStatusHistory",
                sql: "num_nonnulls(\"BookingId\", \"GuesthouseBookingId\") = 1");

            migrationBuilder.CreateIndex(
                name: "IX_GuesthouseBookings_ClientId",
                table: "GuesthouseBookings",
                column: "ClientId");

            migrationBuilder.CreateIndex(
                name: "IX_GuesthouseBookings_ManagerId",
                table: "GuesthouseBookings",
                column: "ManagerId");

            migrationBuilder.CreateIndex(
                name: "IX_GuesthouseBookings_Number",
                table: "GuesthouseBookings",
                column: "Number",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_GuesthouseBookings_RoomId",
                table: "GuesthouseBookings",
                column: "RoomId");

            migrationBuilder.CreateIndex(
                name: "IX_GuesthouseBookings_Status_ExpiresAt",
                table: "GuesthouseBookings",
                columns: new[] { "Status", "ExpiresAt" });

            migrationBuilder.CreateIndex(
                name: "IX_GuesthouseRooms_GuesthouseId",
                table: "GuesthouseRooms",
                column: "GuesthouseId");

            migrationBuilder.CreateIndex(
                name: "IX_Guesthouses_DestinationId_ModerationStatus_IsActive",
                table: "Guesthouses",
                columns: new[] { "DestinationId", "ModerationStatus", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_Guesthouses_PartnerId",
                table: "Guesthouses",
                column: "PartnerId");

            migrationBuilder.CreateIndex(
                name: "IX_RoomNights_RoomId_Date",
                table: "RoomNights",
                columns: new[] { "RoomId", "Date" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_BookingStatusHistory_GuesthouseBookings_GuesthouseBookingId",
                table: "BookingStatusHistory",
                column: "GuesthouseBookingId",
                principalTable: "GuesthouseBookings",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Payments_GuesthouseBookings_GuesthouseBookingId",
                table: "Payments",
                column: "GuesthouseBookingId",
                principalTable: "GuesthouseBookings",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_BookingStatusHistory_GuesthouseBookings_GuesthouseBookingId",
                table: "BookingStatusHistory");

            migrationBuilder.DropForeignKey(
                name: "FK_Payments_GuesthouseBookings_GuesthouseBookingId",
                table: "Payments");

            migrationBuilder.DropTable(
                name: "GuesthouseBookings");

            migrationBuilder.DropTable(
                name: "RoomNights");

            migrationBuilder.DropTable(
                name: "GuesthouseRooms");

            migrationBuilder.DropTable(
                name: "Guesthouses");

            migrationBuilder.DropIndex(
                name: "IX_Payments_GuesthouseBookingId",
                table: "Payments");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Payments_Target",
                table: "Payments");

            migrationBuilder.DropIndex(
                name: "IX_BookingStatusHistory_GuesthouseBookingId",
                table: "BookingStatusHistory");

            migrationBuilder.DropCheckConstraint(
                name: "CK_BookingStatusHistory_Target",
                table: "BookingStatusHistory");

            migrationBuilder.DropColumn(
                name: "GuesthouseBookingId",
                table: "Payments");

            migrationBuilder.DropColumn(
                name: "GuesthouseBookingId",
                table: "BookingStatusHistory");

            migrationBuilder.DropSequence(
                name: "guesthouse_booking_number_seq");

            migrationBuilder.AlterColumn<Guid>(
                name: "BookingId",
                table: "Payments",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "BookingId",
                table: "BookingStatusHistory",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);
        }
    }
}
