using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Features.Bookings;

/// <summary>
/// Граф статусов брони (раздел 6): 6 статусов, 8 переходов. Completed, Cancelled и Expired — конечные.
/// Любой другой переход — 409 (6.1 п.8). Те же правила действуют для гостевых домов.
/// </summary>
public static class BookingStateMachine
{
    private static readonly HashSet<(BookingStatus From, BookingStatus To)> Allowed =
    [
        (BookingStatus.New, BookingStatus.Confirmed),
        (BookingStatus.New, BookingStatus.Paid),
        (BookingStatus.Confirmed, BookingStatus.Paid),
        (BookingStatus.New, BookingStatus.Cancelled),
        (BookingStatus.Confirmed, BookingStatus.Cancelled),
        (BookingStatus.Paid, BookingStatus.Cancelled),
        (BookingStatus.New, BookingStatus.Expired),
        (BookingStatus.Paid, BookingStatus.Completed)
    ];

    public static readonly BookingStatus[] Active = [BookingStatus.New, BookingStatus.Confirmed, BookingStatus.Paid];

    public static bool CanTransition(BookingStatus from, BookingStatus to) => Allowed.Contains((from, to));

    public static int TransitionsCount => Allowed.Count;
}
