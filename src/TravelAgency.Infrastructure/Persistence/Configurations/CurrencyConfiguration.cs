using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Infrastructure.Persistence.Configurations;

public class CurrencyConfiguration : IEntityTypeConfiguration<Currency>
{
    /// <summary>Курсы на момент установки — демонстрационные; Admin обновляет их через PUT /currencies/{code}/rate.</summary>
    private static readonly DateTime SeedDate = new(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);

    public void Configure(EntityTypeBuilder<Currency> builder)
    {
        builder.ToTable("Currencies", t =>
        {
            t.HasCheckConstraint("CK_Currencies_Rate", "\"RateToTjs\" > 0");
            t.HasCheckConstraint("CK_Currencies_Tjs", "\"Code\" <> 'TJS' OR \"RateToTjs\" = 1");
        });
        builder.HasKey(c => c.Code);
        builder.Property(c => c.Code).HasMaxLength(3);
        builder.Property(c => c.Name).HasMaxLength(50).IsRequired();
        builder.Property(c => c.NameEn).HasMaxLength(50);
        builder.Property(c => c.Symbol).HasMaxLength(5).IsRequired();
        builder.Property(c => c.RateToTjs).HasPrecision(12, 6);

        builder.HasData(
            new Currency { Code = "TJS", Name = "Сомони", NameEn = "Somoni", Symbol = "SM", RateToTjs = 1m, UpdatedAt = SeedDate },
            new Currency { Code = "USD", Name = "Доллар США", NameEn = "US dollar", Symbol = "$", RateToTjs = 10.9m, UpdatedAt = SeedDate },
            new Currency { Code = "EUR", Name = "Евро", NameEn = "Euro", Symbol = "€", RateToTjs = 11.8m, UpdatedAt = SeedDate },
            // Архивный курс сохраняется ради старых данных; API и новые формы его не предлагают.
            new Currency { Code = "RUB", Name = "Российский рубль", NameEn = "Russian rouble", Symbol = "₽", RateToTjs = 0.12m, UpdatedAt = SeedDate });
    }
}
