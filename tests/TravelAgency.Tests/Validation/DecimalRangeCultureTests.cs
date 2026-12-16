using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Reflection;
using TravelAgency.Application.Features.Bookings;

namespace TravelAgency.Tests.Validation;

/// <summary>
/// Границы [Range(typeof(decimal), "0.01", ...)] должны разбираться одинаково при любой культуре сервера:
/// в ru-RU десятичный разделитель — запятая, и без ParseLimitsInInvariantCulture проверка падала с 500.
/// </summary>
public class DecimalRangeCultureTests
{
    public static TheoryData<string> Cultures => new() { "ru-RU", "tg-TJ", "en-US" };

    [Theory]
    [MemberData(nameof(Cultures))]
    public void Every_decimal_range_in_dtos_parses_limits_in_invariant_culture(string culture)
    {
        var ranges = typeof(CreatePaymentDto).Assembly.GetTypes()
            .SelectMany(t => t.GetProperties())
            .Select(p => p.GetCustomAttribute<RangeAttribute>())
            .Where(a => a is not null && a.OperandType == typeof(decimal))
            .ToList();
        Assert.NotEmpty(ranges);
        Assert.All(ranges, a => Assert.True(a!.ParseLimitsInInvariantCulture));

        var previous = CultureInfo.CurrentCulture;
        try
        {
            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo(culture);
            var dto = new CreatePaymentDto { Amount = 100.5m, Method = Domain.Enums.PaymentMethod.Cash };
            var results = new List<ValidationResult>();
            Assert.True(Validator.TryValidateObject(dto, new ValidationContext(dto), results, validateAllProperties: true));

            var zero = new CreatePaymentDto { Amount = 0m };
            Assert.False(Validator.TryValidateObject(zero, new ValidationContext(zero), results, validateAllProperties: true));
        }
        finally
        {
            CultureInfo.CurrentCulture = previous;
        }
    }
}
