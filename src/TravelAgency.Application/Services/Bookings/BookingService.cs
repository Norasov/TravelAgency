using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Pricing;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

/// <summary>
/// Оформление (ФТ-5.1–5.5) и изменение (ФТ-5.8) брони. Цена считается только PriceCalculator и фиксируется в брони.
/// Резерв мест — атомарный UPDATE с условием в одной транзакции с созданием брони (6.1 п.2).
/// </summary>
public class BookingService(
    IAppDbContext db,
    IPriceCalculator calculator,
    IBookingAccess access,
    BookingRules rules,
    IBookingWorkflow workflow,
    ILogger<BookingService> logger) : IBookingService
{
    public async Task<GenericResponse<BookingDto>> CreateAsync(CreateBookingDto dto, CancellationToken ct)
    {
        // ClientId: менеджер выбирает клиента, клиент бронирует только на себя (ФТ-9.2).
        Guid clientId;
        if (access.IsStaff)
        {
            if (dto.ClientId is null)
            {
                return GenericResponse<BookingDto>.Fail("Укажите клиента");
            }
            if (!await db.Clients.AnyAsync(c => c.Id == dto.ClientId, ct))
            {
                return GenericResponse<BookingDto>.Fail("Клиент не найден");
            }
            clientId = dto.ClientId.Value;
        }
        else
        {
            var own = await access.CurrentClientIdAsync(ct);
            if (own is null)
            {
                return GenericResponse<BookingDto>.Forbidden("Бронировать может только клиент с заполненной карточкой");
            }
            if (dto.ManualDiscountPercent != 0)
            {
                return GenericResponse<BookingDto>.Fail("Ручную скидку может указать только менеджер");
            }
            clientId = own.Value;
        }

        var quote = await calculator.QuoteAsync(new PriceRequest(dto.DepartureId, dto.RoomTypeId, dto.MealPlanId,
            dto.Adults, dto.Children, dto.Infants, dto.ExtraServiceIds, clientId, dto.ManualDiscountPercent), ct);
        if (!quote.IsSuccess)
        {
            return GenericResponse<BookingDto>.Fail(quote.Error!, quote.ErrorCode);
        }
        var price = quote.Breakdown!;
        var departure = quote.Departure!;

        var state = await db.TourDepartures.AsNoTracking()
            .Where(d => d.Id == dto.DepartureId)
            .Select(d => new { d.Status, Free = d.TotalSeats - d.ReservedSeats })
            .FirstAsync(ct);
        var bookableError = rules.CheckDepartureBookable(state.Status, departure.DaysBeforeStart, departure.IsDomestic, state.Free, price.Seats);
        if (bookableError is not null)
        {
            logger.LogWarning("Бронь на выезд {DepartureId} отклонена: {Reason}", dto.DepartureId, bookableError);
            return GenericResponse<BookingDto>.Conflict(bookableError);
        }

        if (dto.Tourists is { Count: > 0 })
        {
            var touristErrors = await rules.ValidateTouristsAsync(dto.Tourists, dto.Adults, dto.Children, dto.Infants,
                departure.StartDate, departure.EndDate, null, ct);
            if (touristErrors.Count > 0)
            {
                return GenericResponse<BookingDto>.Fail("Ошибка в списке туристов", 400, touristErrors);
            }
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        if (!await workflow.ReserveSeatsAsync(dto.DepartureId, price.Seats, ct))
        {
            await transaction.RollbackAsync(ct);
            return GenericResponse<BookingDto>.Conflict("Недостаточно свободных мест на выезде — их только что заняли");
        }

        var now = rules.UtcNow;
        var sequence = await db.NextBookingNumberAsync(ct);
        var booking = new Booking
        {
            Id = Guid.NewGuid(),
            Number = $"TA-{now.Year}-{sequence:D6}",
            ClientId = clientId,
            TourDepartureId = dto.DepartureId,
            ManagerId = access.IsStaff ? access.UserId : null,
            RoomTypeId = dto.RoomTypeId,
            MealPlanId = dto.MealPlanId,
            AdultsCount = dto.Adults,
            ChildrenCount = dto.Children,
            InfantsCount = dto.Infants,
            Status = BookingStatus.New,
            CreatedAt = now,
            ExpiresAt = rules.ExpiresAt(now),
            Comment = dto.Comment,
            // Процент комиссии копируется в бронь в момент оформления (12.6).
            CommissionPercent = departure.CommissionPercent,
            // ФТ-14.6: исходная цена и курс фиксируются в брони; все суммы брони — в сомони.
            BasePriceOriginal = departure.BasePriceOriginal,
            BasePriceCurrency = departure.BasePriceCurrency,
            ExchangeRate = departure.ExchangeRate
        };
        ApplyPrice(booking, price);
        booking.Services = ToServiceLines(price, booking.Id);
        if (dto.Tourists is { Count: > 0 })
        {
            booking.Tourists = BookingRules.ToEntities(dto.Tourists, booking.Id, departure.StartDate);
        }

        db.Bookings.Add(booking);
        db.BookingStatusHistory.Add(new BookingStatusHistory
        {
            Id = Guid.NewGuid(),
            BookingId = booking.Id,
            FromStatus = null,
            ToStatus = BookingStatus.New,
            ChangedAt = now,
            UserId = access.UserId,
            Comment = dto.ManualDiscountPercent > 0 ? $"Ручная скидка {dto.ManualDiscountPercent}%. {dto.Comment}" : "Бронь создана"
        });
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Бронь {BookingNumber} создана, сумма {Total}, мест {Seats}", booking.Number, booking.TotalAmount, price.Seats);
        await workflow.SendStatusEmailAsync(booking.Id, ct);

        var details = await BookingQueryService.LoadDetailsAsync(db, db.Bookings.IgnoreQueryFilters(), rules, booking.Id, access.IsStaff, ct);
        return GenericResponse<BookingDto>.Created(details!, "Бронь создана");
    }

    /// <summary>ФТ-5.8: изменить состав или услуги можно только в статусе New; стоимость пересчитывается.</summary>
    public async Task<GenericResponse<BookingDto>> UpdateAsync(Guid id, UpdateBookingDto dto, CancellationToken ct)
    {
        var booking = await db.Bookings.IgnoreQueryFilters()
            .Include(b => b.Services)
            .Include(b => b.Tourists)
            .FirstOrDefaultAsync(b => b.Id == id, ct);
        if (booking is null)
        {
            return GenericResponse<BookingDto>.NotFound("Бронь не найдена");
        }
        if (booking.Status != BookingStatus.New)
        {
            return GenericResponse<BookingDto>.Conflict("Изменить бронь можно только в статусе New");
        }

        var quote = await calculator.QuoteAsync(new PriceRequest(booking.TourDepartureId, dto.RoomTypeId, dto.MealPlanId,
            dto.Adults, dto.Children, dto.Infants, dto.ExtraServiceIds, booking.ClientId, dto.ManualDiscountPercent,
            // Правило 3.6 и ФТ-14.6: цена тура и курс из брони не меняются при пересчёте состава.
            new FrozenBasePrice(booking.BasePriceOriginal, booking.BasePriceCurrency, booking.ExchangeRate)), ct);
        if (!quote.IsSuccess)
        {
            return GenericResponse<BookingDto>.Fail(quote.Error!, quote.ErrorCode);
        }
        var price = quote.Breakdown!;

        if (booking.Tourists.Count > 0 &&
            (dto.Adults != booking.AdultsCount || dto.Children != booking.ChildrenCount || dto.Infants != booking.InfantsCount))
        {
            return GenericResponse<BookingDto>.Fail("Состав изменился — сначала обновите список туристов (PUT /bookings/{id}/tourists) или очистите его");
        }

        var delta = price.Seats - booking.SeatsCount;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (delta > 0 && !await workflow.ReserveSeatsAsync(booking.TourDepartureId, delta, ct))
        {
            await transaction.RollbackAsync(ct);
            return GenericResponse<BookingDto>.Conflict("Недостаточно свободных мест для изменения состава");
        }
        if (delta < 0)
        {
            await workflow.ReleaseSeatsAsync(booking.TourDepartureId, -delta, ct);
        }

        booking.RoomTypeId = dto.RoomTypeId;
        booking.MealPlanId = dto.MealPlanId;
        booking.AdultsCount = dto.Adults;
        booking.ChildrenCount = dto.Children;
        booking.InfantsCount = dto.Infants;
        booking.Comment = dto.Comment ?? booking.Comment;
        ApplyPrice(booking, price);

        db.BookingServices.RemoveRange(booking.Services);
        db.BookingServices.AddRange(ToServiceLines(price, booking.Id));

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Бронь {BookingNumber} изменена, новая сумма {Total}", booking.Number, booking.TotalAmount);
        var details = await BookingQueryService.LoadDetailsAsync(db, db.Bookings.IgnoreQueryFilters(), rules, booking.Id, access.IsStaff, ct);
        return GenericResponse<BookingDto>.Ok(details!, "Бронь изменена, стоимость пересчитана");
    }

    /// <summary>Разбивка цены фиксируется в брони и потом не пересчитывается (3.6).</summary>
    private static void ApplyPrice(Booking booking, PriceBreakdown price)
    {
        booking.BaseAmount = price.BaseAmount;
        booking.MealAmount = price.MealAmount;
        booking.ServicesAmount = price.ServicesAmount;
        booking.DiscountPercent = price.DiscountPercent;
        booking.DiscountAmount = price.DiscountAmount;
        booking.TotalAmount = price.Total;
        booking.PrepaymentAmount = price.Prepayment;
        (booking.CommissionAmount, booking.PartnerAmount) = Commission.Split(price.Total, booking.CommissionPercent);
    }

    private static List<BookingExtra> ToServiceLines(PriceBreakdown price, Guid bookingId) =>
        price.Services.Select(s => new BookingExtra
        {
            Id = Guid.NewGuid(),
            BookingId = bookingId,
            ExtraServiceId = s.ExtraServiceId,
            UnitPrice = s.UnitPrice,
            Quantity = s.Quantity,
            Amount = s.Amount
        }).ToList();
}
