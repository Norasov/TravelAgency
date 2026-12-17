using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Bookings;

/// <summary>
/// Оплаты (ФТ-7.1–7.3). Только в базовой валюте (ФТ-14.4). Сумма оплат не превышает TotalAmount:
/// проверка и увеличение PaidAmount — одним атомарным UPDATE с условием.
/// </summary>
public class PaymentService(
    IAppDbContext db,
    IBookingAccess access,
    BookingRules rules,
    IBookingWorkflow workflow,
    ILogger<PaymentService> logger) : IPaymentService
{
    public async Task<GenericResponse<BookingDto>> AddPaymentAsync(Guid bookingId, CreatePaymentDto dto, CancellationToken ct)
    {
        var current = await db.Bookings.IgnoreQueryFilters().AsNoTracking()
            .Where(b => b.Id == bookingId)
            .Select(b => new { b.Status, b.TotalAmount, b.PaidAmount })
            .FirstOrDefaultAsync(ct);
        if (current is null)
        {
            return GenericResponse<BookingDto>.NotFound("Бронь не найдена");
        }
        if (current.Status is not (BookingStatus.New or BookingStatus.Confirmed))
        {
            return GenericResponse<BookingDto>.Conflict($"Оплату можно внести только по брони в статусе New или Confirmed (сейчас {current.Status})");
        }

        var paidAt = dto.PaidAt?.ToUniversalTime() ?? rules.UtcNow;
        if (paidAt > rules.UtcNow.AddMinutes(5))
        {
            return GenericResponse<BookingDto>.Fail("Дата оплаты не может быть в будущем");
        }

        var amount = dto.Amount;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        var updated = await db.Bookings.IgnoreQueryFilters()
            .Where(b => b.Id == bookingId &&
                        (b.Status == BookingStatus.New || b.Status == BookingStatus.Confirmed) &&
                        b.PaidAmount + amount <= b.TotalAmount)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.PaidAmount, b => b.PaidAmount + amount), ct);
        if (updated == 0)
        {
            await transaction.RollbackAsync(ct);
            logger.LogWarning("Оплата по брони {BookingId} отклонена: переплата или неверный статус", bookingId);
            return GenericResponse<BookingDto>.Conflict(
                $"Сумма оплат превышает стоимость брони: осталось оплатить {current.TotalAmount - current.PaidAmount:0.##}");
        }

        db.Payments.Add(new Payment
        {
            Id = Guid.NewGuid(),
            BookingId = bookingId,
            Type = PaymentType.Payment,
            Method = dto.Method,
            Amount = amount,
            PaidAt = paidAt,
            UserId = access.UserId,
            Comment = dto.Comment
        });

        var booking = await db.Bookings.IgnoreQueryFilters()
            .Include(b => b.Tourists)
            .Include(b => b.TourDeparture)
            .FirstAsync(b => b.Id == bookingId, ct);

        var before = booking.Status;
        var warning = (string?)null;
        if (booking.PaidAmount == booking.TotalAmount)
        {
            if (rules.PassportsComplete(booking, booking.TourDeparture!.EndDate))
            {
                workflow.ChangeStatus(booking, BookingStatus.Paid, "Оплачено 100%", access.UserId);
            }
            else
            {
                if (booking.Status == BookingStatus.New)
                {
                    workflow.ChangeStatus(booking, BookingStatus.Confirmed, "Оплачено 100%, ждём паспорта туристов", access.UserId);
                }
                warning = "Оплачено 100%, но для статуса Paid нужно внести всех туристов с паспортами";
            }
        }
        else if (booking.Status == BookingStatus.New && rules.ReachesConfirmation(booking.PaidAmount, booking.TotalAmount))
        {
            workflow.ChangeStatus(booking, BookingStatus.Confirmed, "Внесена предоплата", access.UserId);
        }

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Оплата {Amount} по брони {BookingNumber} принята, оплачено {Paid} из {Total}",
            amount, booking.Number, booking.PaidAmount, booking.TotalAmount);
        if (booking.Status != before)
        {
            await workflow.SendStatusEmailAsync(booking.Id, ct);
        }

        var details = await BookingQueryService.LoadDetailsAsync(db, db.Bookings.IgnoreQueryFilters(), rules, booking.Id, access.IsStaff, ct);
        if (warning is not null && !details!.Warnings.Contains(warning))
        {
            details.Warnings.Insert(0, warning);
        }
        return GenericResponse<BookingDto>.Created(details!, "Оплата принята");
    }
}
