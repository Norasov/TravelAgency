using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Common;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

/// <summary>Правила бронирования раздела 6.1 без побочных эффектов.</summary>
public class BookingRules(IAppDbContext db, IDateTimeProvider clock, IOptions<BookingOptions> options)
{
    private readonly BookingOptions _options = options.Value;

    public BookingOptions Options => _options;

    public DateTime UtcNow => clock.UtcNow;

    public int DaysBefore(DateOnly start) => start.DayNumber - clock.Today.DayNumber;

    public DateTime ExpiresAt(DateTime createdAt) => createdAt.AddHours(_options.ExpirationHours);

    /// <summary>6.1 п.1, ФТ-12.4: только Open, минимум дней до начала, свободных мест ≥ A + C.</summary>
    public string? CheckDepartureBookable(DepartureStatus status, int daysBefore, bool isDomestic, int freeSeats, int seats)
    {
        if (status != DepartureStatus.Open)
        {
            return "Выезд закрыт для бронирования";
        }
        var minDays = isDomestic ? _options.DomesticMinDaysBeforeStart : _options.MinDaysBeforeStart;
        if (daysBefore < minDays)
        {
            return $"Бронировать этот выезд можно не позднее чем за {minDays} дн. до начала";
        }
        return freeSeats < seats ? $"Недостаточно свободных мест: осталось {freeSeats}, нужно {seats}" : null;
    }

    /// <summary>Категория туриста по возрасту на дату начала выезда (5.1).</summary>
    public static TouristCategory CategoryFor(DateOnly birthDate, DateOnly startDate)
    {
        var age = startDate.Year - birthDate.Year;
        if (birthDate > startDate.AddYears(-age))
        {
            age--;
        }
        return age switch
        {
            < 2 => TouristCategory.Infant,
            < 12 => TouristCategory.Child,
            _ => TouristCategory.Adult
        };
    }

    /// <summary>Паспорт действует минимум 6 месяцев после EndDate (6.1 п.6).</summary>
    public bool PassportValid(DateOnly? expiry, DateOnly endDate) =>
        expiry is not null && expiry.Value >= endDate.AddMonths(_options.PassportValidMonthsAfterEnd);

    /// <summary>Все туристы внесены с действующими паспортами — условие перехода в Paid.</summary>
    public bool PassportsComplete(Booking booking, DateOnly endDate) =>
        booking.Tourists.Count == booking.AdultsCount + booking.ChildrenCount + booking.InfantsCount &&
        booking.Tourists.All(t => !string.IsNullOrWhiteSpace(t.PassportNumber) && PassportValid(t.PassportExpiry, endDate));

    /// <summary>Оплачено ≥ 30% Total → Confirmed (ФТ-7.3).</summary>
    public bool ReachesConfirmation(decimal paid, decimal total) => paid >= Money.Percent(total, _options.ConfirmPaidPercent);

    /// <summary>
    /// ФТ-5.5 и 6.1 п.7: туристы по категориям совпадают с составом брони, паспорта действительны,
    /// один паспорт не в двух активных бронях на пересекающиеся даты.
    /// </summary>
    public async Task<List<string>> ValidateTouristsAsync(IReadOnlyList<TouristInputDto> tourists, int adults, int children,
        int infants, DateOnly start, DateOnly end, Guid? excludeBookingId, CancellationToken ct)
    {
        var errors = new List<string>();
        var categories = tourists.Select(t => CategoryFor(t.BirthDate, start)).ToList();
        var a = categories.Count(c => c == TouristCategory.Adult);
        var c = categories.Count(x => x == TouristCategory.Child);
        var i = categories.Count(x => x == TouristCategory.Infant);
        if (a != adults || c != children || i != infants)
        {
            errors.Add($"Состав туристов по возрасту на дату выезда: взрослых {a}, детей {c}, младенцев {i}; " +
                       $"в брони: взрослых {adults}, детей {children}, младенцев {infants}");
        }

        foreach (var tourist in tourists.Where(t => t.BirthDate > start))
        {
            errors.Add($"Турист {tourist.LastName} {tourist.FirstName}: дата рождения позже даты выезда");
        }

        foreach (var tourist in tourists.Where(t => t.PassportNumber is not null && !PassportValid(t.PassportExpiry, end)))
        {
            errors.Add($"Турист {tourist.LastName} {tourist.FirstName}: паспорт должен действовать минимум " +
                       $"{_options.PassportValidMonthsAfterEnd} мес. после окончания поездки ({end.AddMonths(_options.PassportValidMonthsAfterEnd):dd.MM.yyyy})");
        }

        var passports = tourists.Where(t => !string.IsNullOrWhiteSpace(t.PassportNumber))
            .Select(t => t.PassportNumber!.Trim().ToUpperInvariant()).ToList();
        if (passports.Count != passports.Distinct().Count())
        {
            errors.Add("Один паспорт указан у нескольких туристов");
        }

        if (passports.Count > 0)
        {
            var active = BookingStateMachine.Active;
            var busy = await db.BookingTourists.AsNoTracking()
                .Where(t => t.PassportNumber != null && passports.Contains(t.PassportNumber) &&
                            t.BookingId != excludeBookingId &&
                            active.Contains(t.Booking!.Status) &&
                            t.Booking.TourDeparture!.StartDate <= end && t.Booking.TourDeparture.EndDate >= start)
                .Select(t => t.Booking!.Number)
                .Distinct()
                .ToListAsync(ct);
            if (busy.Count > 0)
            {
                errors.Add($"Турист с таким паспортом уже едет по активной брони на пересекающиеся даты ({string.Join(", ", busy)})");
            }
        }

        return errors;
    }

    public static List<BookingTourist> ToEntities(IEnumerable<TouristInputDto> tourists, Guid bookingId, DateOnly start) =>
        tourists.Select(t => new BookingTourist
        {
            Id = Guid.NewGuid(),
            BookingId = bookingId,
            LastName = t.LastName.Trim(),
            FirstName = t.FirstName.Trim(),
            BirthDate = t.BirthDate,
            PassportNumber = string.IsNullOrWhiteSpace(t.PassportNumber) ? null : t.PassportNumber.Trim().ToUpperInvariant(),
            PassportExpiry = t.PassportExpiry,
            Category = CategoryFor(t.BirthDate, start)
        }).ToList();
}
