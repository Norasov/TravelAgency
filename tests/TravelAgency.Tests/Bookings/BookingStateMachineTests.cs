using TravelAgency.Application.Features.Bookings;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Tests.Bookings;

public class BookingStateMachineTests
{
    [Fact]
    public void Graph_has_8_transitions() => Assert.Equal(8, BookingStateMachine.TransitionsCount);

    [Theory]
    [InlineData(BookingStatus.Cancelled, BookingStatus.Paid)]
    [InlineData(BookingStatus.Expired, BookingStatus.New)]
    [InlineData(BookingStatus.Completed, BookingStatus.Cancelled)]
    [InlineData(BookingStatus.Confirmed, BookingStatus.Expired)]
    [InlineData(BookingStatus.Confirmed, BookingStatus.Completed)]
    public void Forbidden_transitions(BookingStatus from, BookingStatus to) =>
        Assert.False(BookingStateMachine.CanTransition(from, to));

    [Theory]
    [InlineData(BookingStatus.New, BookingStatus.Paid)]
    [InlineData(BookingStatus.Paid, BookingStatus.Completed)]
    [InlineData(BookingStatus.Paid, BookingStatus.Cancelled)]
    public void Allowed_transitions(BookingStatus from, BookingStatus to) =>
        Assert.True(BookingStateMachine.CanTransition(from, to));
}
