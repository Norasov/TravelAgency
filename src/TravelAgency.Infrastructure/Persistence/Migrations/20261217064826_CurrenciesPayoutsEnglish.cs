using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace TravelAgency.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class CurrenciesPayoutsEnglish : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BasePriceCurrency",
                table: "Tours",
                type: "character varying(3)",
                maxLength: 3,
                nullable: false,
                defaultValue: "TJS");

            migrationBuilder.AddColumn<string>(
                name: "DescriptionEn",
                table: "Tours",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IncludedEn",
                table: "Tours",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TitleEn",
                table: "Tours",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DescriptionEn",
                table: "Hotels",
                type: "character varying(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "Hotels",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DescriptionEn",
                table: "Destinations",
                type: "character varying(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "Destinations",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "Countries",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DisplayCurrency",
                table: "Clients",
                type: "character varying(3)",
                maxLength: 3,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PreferredLanguage",
                table: "Clients",
                type: "character varying(2)",
                maxLength: 2,
                nullable: false,
                defaultValue: "ru");

            migrationBuilder.AddColumn<string>(
                name: "BasePriceCurrency",
                table: "Bookings",
                type: "character varying(3)",
                maxLength: 3,
                nullable: false,
                defaultValue: "TJS");

            migrationBuilder.AddColumn<decimal>(
                name: "BasePriceOriginal",
                table: "Bookings",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "ExchangeRate",
                table: "Bookings",
                type: "numeric(12,6)",
                precision: 12,
                scale: 6,
                nullable: false,
                defaultValue: 1m);

            // Брони до этого этапа считались в сомони: исходная цена — BasePrice тура, курс 1.
            migrationBuilder.Sql("""
                UPDATE "Bookings" b SET "BasePriceOriginal" = t."BasePrice"
                FROM "TourDepartures" d JOIN "Tours" t ON t."Id" = d."TourId"
                WHERE d."Id" = b."TourDepartureId";
                """);

            migrationBuilder.CreateTable(
                name: "Currencies",
                columns: table => new
                {
                    Code = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    Name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    NameEn = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    Symbol = table.Column<string>(type: "character varying(5)", maxLength: 5, nullable: false),
                    RateToTjs = table.Column<decimal>(type: "numeric(12,6)", precision: 12, scale: 6, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedBy = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Currencies", x => x.Code);
                    table.CheckConstraint("CK_Currencies_Rate", "\"RateToTjs\" > 0");
                    table.CheckConstraint("CK_Currencies_Tjs", "\"Code\" <> 'TJS' OR \"RateToTjs\" = 1");
                });

            migrationBuilder.CreateTable(
                name: "PartnerPayouts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    PartnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    PeriodFrom = table.Column<DateOnly>(type: "date", nullable: false),
                    PeriodTo = table.Column<DateOnly>(type: "date", nullable: false),
                    BookingsCount = table.Column<int>(type: "integer", nullable: false),
                    GrossAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    CommissionAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    PayoutAmount = table.Column<decimal>(type: "numeric(12,2)", precision: 12, scale: 2, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    PaidAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UserId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PartnerPayouts", x => x.Id);
                    table.CheckConstraint("CK_PartnerPayouts_Amounts", "\"BookingsCount\" >= 0 AND \"GrossAmount\" >= 0 AND \"CommissionAmount\" >= 0 AND \"PayoutAmount\" >= 0");
                    table.CheckConstraint("CK_PartnerPayouts_Period", "\"PeriodTo\" >= \"PeriodFrom\"");
                    table.ForeignKey(
                        name: "FK_PartnerPayouts_Partners_PartnerId",
                        column: x => x.PartnerId,
                        principalTable: "Partners",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "Currencies",
                columns: new[] { "Code", "Name", "NameEn", "RateToTjs", "Symbol", "UpdatedAt", "UpdatedBy" },
                values: new object[,]
                {
                    { "EUR", "Евро", "Euro", 11.8m, "€", new DateTime(2026, 12, 1, 0, 0, 0, 0, DateTimeKind.Utc), null },
                    { "RUB", "Российский рубль", "Russian rouble", 0.12m, "₽", new DateTime(2026, 12, 1, 0, 0, 0, 0, DateTimeKind.Utc), null },
                    { "TJS", "Сомони", "Somoni", 1m, "SM", new DateTime(2026, 12, 1, 0, 0, 0, 0, DateTimeKind.Utc), null },
                    { "USD", "Доллар США", "US dollar", 10.9m, "$", new DateTime(2026, 12, 1, 0, 0, 0, 0, DateTimeKind.Utc), null }
                });

            migrationBuilder.CreateIndex(
                name: "IX_Tours_BasePriceCurrency",
                table: "Tours",
                column: "BasePriceCurrency");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Bookings_ExchangeRate",
                table: "Bookings",
                sql: "\"ExchangeRate\" > 0");

            migrationBuilder.CreateIndex(
                name: "IX_PartnerPayouts_PartnerId_PeriodFrom_PeriodTo",
                table: "PartnerPayouts",
                columns: new[] { "PartnerId", "PeriodFrom", "PeriodTo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PartnerPayouts_Status",
                table: "PartnerPayouts",
                column: "Status");

            migrationBuilder.AddForeignKey(
                name: "FK_Tours_Currencies_BasePriceCurrency",
                table: "Tours",
                column: "BasePriceCurrency",
                principalTable: "Currencies",
                principalColumn: "Code",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Tours_Currencies_BasePriceCurrency",
                table: "Tours");

            migrationBuilder.DropTable(
                name: "Currencies");

            migrationBuilder.DropTable(
                name: "PartnerPayouts");

            migrationBuilder.DropIndex(
                name: "IX_Tours_BasePriceCurrency",
                table: "Tours");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Bookings_ExchangeRate",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "BasePriceCurrency",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "DescriptionEn",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "IncludedEn",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "TitleEn",
                table: "Tours");

            migrationBuilder.DropColumn(
                name: "DescriptionEn",
                table: "Hotels");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "Hotels");

            migrationBuilder.DropColumn(
                name: "DescriptionEn",
                table: "Destinations");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "Destinations");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "Countries");

            migrationBuilder.DropColumn(
                name: "DisplayCurrency",
                table: "Clients");

            migrationBuilder.DropColumn(
                name: "PreferredLanguage",
                table: "Clients");

            migrationBuilder.DropColumn(
                name: "BasePriceCurrency",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "BasePriceOriginal",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "ExchangeRate",
                table: "Bookings");
        }
    }
}
