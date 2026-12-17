using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Payouts;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services;

/// <summary>
/// Выплаты партнёрам (12.6). В выплату входят только брони, деньги по которым агентство уже заработало:
/// Completed (дата окончания тура или выезда из гостевого дома — в периоде) и отменённые со штрафом
/// (дата отмены — в периоде). Будущие поездки партнёру не передаются; брони, отменённые самим партнёром, дают 0.
/// Суммы берутся из зафиксированных в бронях долей CommissionAmount / PartnerAmount — процент партнёра не пересчитывается.
/// </summary>
public class PayoutService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IDateTimeProvider clock,
    INotificationService notifications,
    ILogger<PayoutService> logger) : IPayoutService
{
    private const string NotFound = "Выплата не найдена";

    private sealed record Share(Guid PartnerId, int Count, decimal Gross, decimal Commission, decimal Partner);

    public async Task<int> CreateForPreviousMonthAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var from = new DateOnly(today.Year, today.Month, 1).AddMonths(-1);
        return await CreateForPeriodAsync(from, from.AddMonths(1).AddDays(-1), ct);
    }

    public async Task<int> CreateForPeriodAsync(DateOnly from, DateOnly to, CancellationToken ct)
    {
        var fromUtc = clock.ToUtc(from);
        var toUtc = clock.ToUtc(to.AddDays(1));

        // Агрегация на стороне БД: по партнёру — число броней, выручка, доля агентства и доля партнёра.
        var tours = await db.Bookings.AsNoTracking()
            .Where(b => b.TourDeparture!.Tour!.PartnerId != null &&
                        ((b.Status == BookingStatus.Completed && b.TourDeparture.EndDate >= from && b.TourDeparture.EndDate <= to) ||
                         (b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0 && b.CancelledAt >= fromUtc && b.CancelledAt < toUtc)))
            .GroupBy(b => b.TourDeparture!.Tour!.PartnerId!.Value)
            .Select(g => new Share(g.Key, g.Count(),
                g.Sum(b => b.Status == BookingStatus.Completed ? b.TotalAmount : b.PenaltyAmount),
                g.Sum(b => b.CommissionAmount), g.Sum(b => b.PartnerAmount)))
            .ToListAsync(ct);
        var houses = await db.GuesthouseBookings.AsNoTracking()
            .Where(b => (b.Status == BookingStatus.Completed && b.CheckOut >= from && b.CheckOut <= to) ||
                        (b.Status == BookingStatus.Cancelled && b.PenaltyAmount > 0 && b.CancelledAt >= fromUtc && b.CancelledAt < toUtc))
            .GroupBy(b => b.Room!.Guesthouse!.PartnerId)
            .Select(g => new Share(g.Key, g.Count(),
                g.Sum(b => b.Status == BookingStatus.Completed ? b.TotalAmount : b.PenaltyAmount),
                g.Sum(b => b.CommissionAmount), g.Sum(b => b.PartnerAmount)))
            .ToListAsync(ct);

        var existing = await db.PartnerPayouts.AsNoTracking()
            .Where(p => p.PeriodFrom == from && p.PeriodTo == to)
            .Select(p => p.PartnerId)
            .ToListAsync(ct);
        var now = clock.UtcNow;
        var created = tours.Concat(houses)
            .GroupBy(s => s.PartnerId)
            .Where(g => !existing.Contains(g.Key))
            .Select(g => new PartnerPayout
            {
                Id = Guid.NewGuid(),
                PartnerId = g.Key,
                PeriodFrom = from,
                PeriodTo = to,
                BookingsCount = g.Sum(s => s.Count),
                GrossAmount = g.Sum(s => s.Gross),
                CommissionAmount = g.Sum(s => s.Commission),
                PayoutAmount = g.Sum(s => s.Partner),
                Status = PayoutStatus.Pending,
                CreatedAt = now
            })
            .ToList();
        if (created.Count == 0)
        {
            return 0;
        }

        db.PartnerPayouts.AddRange(created);
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException)
        {
            // Тройка (PartnerId, PeriodFrom, PeriodTo) уникальна: параллельный запуск уже создал выплаты.
            logger.LogWarning("Выплаты за {From}–{To} уже созданы параллельным запуском", from, to);
            return 0;
        }
        foreach (var p in created)
        {
            logger.LogInformation("Выплата партнёру {PartnerId} за {From}–{To}: броней {Count}, к выплате {Amount}",
                p.PartnerId, from, to, p.BookingsCount, p.PayoutAmount);
        }
        return created.Count;
    }

    public async Task<PagedResponse<PartnerPayoutDto>> GetListAsync(PayoutFilter filter, CancellationToken ct)
    {
        var query = db.PartnerPayouts.AsNoTracking()
            .WhereIf(filter.PartnerId.HasValue, p => p.PartnerId == filter.PartnerId)
            .WhereIf(filter.Status.HasValue, p => p.Status == filter.Status)
            .WhereIf(filter.DateFrom.HasValue, p => p.PeriodFrom >= filter.DateFrom)
            .WhereIf(filter.DateTo.HasValue, p => p.PeriodFrom <= filter.DateTo);
        return await PageAsync(query, filter, withDetails: true, ct);
    }

    public async Task<PagedResponse<PartnerPayoutDto>> GetMyAsync(PagedFilter filter, CancellationToken ct)
    {
        var partnerId = currentUser.PartnerId ?? Guid.Empty;
        return await PageAsync(db.PartnerPayouts.AsNoTracking().Where(p => p.PartnerId == partnerId), filter, withDetails: false, ct);
    }

    /// <summary>Admin перевёл деньги вне системы и отмечает выплату. Условный UPDATE: Paid повторно — 409.</summary>
    public async Task<GenericResponse<PartnerPayoutDto>> MarkPaidAsync(Guid id, CancellationToken ct)
    {
        var now = clock.UtcNow;
        var userId = currentUser.UserId;
        var updated = await db.PartnerPayouts
            .Where(p => p.Id == id && p.Status == PayoutStatus.Pending)
            .ExecuteUpdateAsync(s => s
                .SetProperty(p => p.Status, PayoutStatus.Paid)
                .SetProperty(p => p.PaidAt, now)
                .SetProperty(p => p.UserId, userId), ct);
        if (updated == 0)
        {
            return await db.PartnerPayouts.AnyAsync(p => p.Id == id, ct)
                ? GenericResponse<PartnerPayoutDto>.Conflict("Выплата уже отмечена как выполненная")
                : GenericResponse<PartnerPayoutDto>.NotFound(NotFound);
        }

        var payout = (await PageAsync(db.PartnerPayouts.AsNoTracking().Where(p => p.Id == id), new PagedFilter(), true, ct)).Data!.First();
        logger.LogInformation("Выплата {PayoutId} партнёру {PartnerId} отмечена выполненной: {Amount}", id, payout.PartnerId, payout.PayoutAmount);
        var email = await db.Partners.Where(p => p.Id == payout.PartnerId)
            .Select(p => db.Users.Where(u => u.Id == p.UserId).Select(u => u.Email).FirstOrDefault())
            .FirstOrDefaultAsync(ct);
        await notifications.SendAsync(email, $"Выплата за {payout.PeriodFrom:MM.yyyy} выполнена",
            $"""
             Здравствуйте!

             Агентство перевело выплату за период {payout.PeriodFrom:dd.MM.yyyy} — {payout.PeriodTo:dd.MM.yyyy}.
             Броней: {payout.BookingsCount}. Выручка: {payout.GrossAmount:#,0} сомони, комиссия агентства: {payout.CommissionAmount:#,0} сомони.
             К выплате: {payout.PayoutAmount:#,0} сомони.
             """, ct);
        return GenericResponse<PartnerPayoutDto>.Ok(payout, "Выплата отмечена выполненной");
    }

    private static async Task<PagedResponse<PartnerPayoutDto>> PageAsync(IQueryable<PartnerPayout> query, PagedFilter filter,
        bool withDetails, CancellationToken ct)
    {
        var total = await query.CountAsync(ct);
        var items = await query
            .OrderByDescending(p => p.PeriodFrom).ThenBy(p => p.Partner!.CompanyName).ThenBy(p => p.Id)
            .Page(filter)
            .Select(p => new PartnerPayoutDto
            {
                Id = p.Id,
                PartnerId = p.PartnerId,
                PartnerName = p.Partner!.CompanyName,
                PeriodFrom = p.PeriodFrom,
                PeriodTo = p.PeriodTo,
                BookingsCount = p.BookingsCount,
                GrossAmount = p.GrossAmount,
                CommissionAmount = p.CommissionAmount,
                PayoutAmount = p.PayoutAmount,
                Status = p.Status,
                CreatedAt = p.CreatedAt,
                PaidAt = p.PaidAt,
                PayoutDetails = withDetails ? p.Partner.PayoutDetails : null
            })
            .ToListAsync(ct);
        return PagedResponse<PartnerPayoutDto>.Create(items, total, filter);
    }
}
