using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Tests.Bookings;

public class PenaltyPolicyTests
{
    private readonly PenaltyPolicy _policy = new(new PenaltyOptions());

    /// <summary>6.2: 30+ → 0%, 15–29 → 25%, 7–14 → 50%, меньше 7 → 100%.</summary>
    [Theory]
    [InlineData(60, 0)]
    [InlineData(30, 0)]
    [InlineData(29, 25)]
    [InlineData(20, 25)]
    [InlineData(15, 25)]
    [InlineData(14, 50)]
    [InlineData(7, 50)]
    [InlineData(6, 100)]
    [InlineData(0, 100)]
    public void Foreign_tour_boundaries_30_15_7(int days, decimal expected) =>
        Assert.Equal(expected, _policy.PercentFor(PenaltyKind.Foreign, days));

    /// <summary>ФТ-12.6: 3+ → 0%, 1–2 → 50%, меньше 1 (в день выезда) → 100%.</summary>
    [Theory]
    [InlineData(10, 0)]
    [InlineData(3, 0)]
    [InlineData(2, 50)]
    [InlineData(1, 50)]
    [InlineData(0, 100)]
    public void Domestic_tour_boundaries_3_1(int days, decimal expected) =>
        Assert.Equal(expected, _policy.PercentFor(PenaltyKind.Domestic, days));

    /// <summary>ФТ-13.8: 7+ → 0%, 2–6 → 30%, меньше 2 → 100%.</summary>
    [Theory]
    [InlineData(30, 0)]
    [InlineData(7, 0)]
    [InlineData(6, 30)]
    [InlineData(2, 30)]
    [InlineData(1, 100)]
    [InlineData(0, 100)]
    public void Guesthouse_boundaries_7_2(int days, decimal expected) =>
        Assert.Equal(expected, _policy.PercentFor(PenaltyKind.Guesthouse, days));

    [Fact]
    public void Cancel_20_days_before_takes_25_percent_and_refunds_the_rest()
    {
        // Пример 5.4 оплачен полностью, отмена за 20 дней.
        var result = _policy.Calculate(PenaltyKind.Foreign, 20, total: 1_510_227m, paid: 1_510_227m, noPenalty: false);

        Assert.Equal(25m, result.Percent);
        Assert.Equal(377_557m, result.Penalty);   // 377 556.75 → 377 557
        Assert.Equal(1_132_670m, result.Refund);
    }

    [Fact]
    public void Refund_is_never_negative()
    {
        var result = _policy.Calculate(PenaltyKind.Foreign, 3, total: 1_000m, paid: 300m, noPenalty: false);

        Assert.Equal(1_000m, result.Penalty);
        Assert.Equal(0m, result.Refund);
    }

    [Fact]
    public void New_booking_or_agency_cancellation_has_no_penalty()
    {
        var result = _policy.Calculate(PenaltyKind.Foreign, 1, total: 1_000m, paid: 300m, noPenalty: true);

        Assert.Equal(0m, result.Penalty);
        Assert.Equal(300m, result.Refund);
    }
}
