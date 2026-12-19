using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common;
using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Guesthouses;
using TravelAgency.Application.Features.Pricing;
using TravelAgency.Application.Notifications;
using TravelAgency.Application.Options;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Services.Guesthouses;

/// <summary>
/// Брони гостевых домов (12.5). Total = PricePerNight × Nights × RoomsCount − ручная скидка (ФТ-13.4).
/// Резерв: для каждой ночи атомарный UPDATE с условием BookedCount + BlockedCount + RoomsCount ≤ Quantity
/// в одной транзакции; хоть одна ночь не прошла — откат, 409 (ФТ-13.5). Статусы и предоплата — как у туров.
/// </summary>
public class GuesthouseBookingService(
    IAppDbContext db,
    IBookingAccess access,
    IDateTimeProvider clock,
    IPhoneNumberService phones,
    INotificationService notifications,
    IOptions<BookingOptions> bookingOptions,
    IOptions<PricingOptions> pricingOptions,
    IOptions<PenaltyOptions> penaltyOptions,
    ILogger<GuesthouseBookingService> logger) : IGuesthouseBookingService
{
    private const string NotFound = "Бронь не найдена";
    private const string NoRooms = "Нет свободных комнат на выбранные даты";
    private readonly BookingOptions _booking = bookingOptions.Value;
    private readonly PricingOptions _pricing = pricingOptions.Value;
    private readonly PenaltyPolicy _penalties = new(penaltyOptions.Value);

    public async Task<GenericResponse<GuesthouseBookingDto>> CreateAsync(CreateGuesthouseBookingDto dto, CancellationToken ct)
    {
        // Клиент бронирует только на себя: ClientId — из токена (ФТ-9.2). Чужой ClientId принимает только сотрудник.
        Guid clientId;
        if (access.IsStaff)
        {
            if (dto.ClientId is not { } id || !await db.Clients.AnyAsync(c => c.Id == id, ct))
            {
                return GenericResponse<GuesthouseBookingDto>.Fail("Клиент не найден");
            }
            clientId = id;
        }
        else
        {
            if (await access.CurrentClientIdAsync(ct) is not { } own)
            {
                return GenericResponse<GuesthouseBookingDto>.Fail("Бронировать может клиент или менеджер", 403);
            }
            if (dto.ClientId is { } other && other != own)
            {
                return GenericResponse<GuesthouseBookingDto>.Fail("Клиент бронирует только на себя", 403);
            }
            clientId = own;
        }
        if (dto.ManualDiscountPercent != 0 && !access.IsStaff)
        {
            return GenericResponse<GuesthouseBookingDto>.Fail("Ручную скидку может указать только менеджер");
        }
        if (dto.ManualDiscountPercent < 0 || dto.ManualDiscountPercent > _pricing.MaxManualPercent)
        {
            return GenericResponse<GuesthouseBookingDto>.Fail($"Ручная скидка — от 0 до {_pricing.MaxManualPercent}%");
        }

        var today = clock.Today;
        if (dto.CheckIn < today)
        {
            return GenericResponse<GuesthouseBookingDto>.Fail("Дата заезда не может быть в прошлом");
        }
        if (dto.CheckOut <= dto.CheckIn)
        {
            return GenericResponse<GuesthouseBookingDto>.Fail("Дата выезда должна быть позже даты заезда");
        }
        var nights = dto.CheckOut.DayNumber - dto.CheckIn.DayNumber;
        if (nights > GuesthouseRules.MaxNights)
        {
            return GenericResponse<GuesthouseBookingDto>.Fail($"Не больше {GuesthouseRules.MaxNights} ночей");
        }

        var visible = GuesthouseRules.PubliclyVisible;
        var room = await db.GuesthouseRooms.AsNoTracking()
            .Where(r => r.Id == dto.RoomId && r.IsActive)
            .Select(r => new
            {
                r.Id, r.Name, r.Capacity, r.Quantity, r.PricePerNight, r.GuesthouseId,
                r.Guesthouse!.Partner!.CommissionPercent,
                Visible = db.Guesthouses.Where(g => g.Id == r.GuesthouseId).Any(visible)
            })
            .FirstOrDefaultAsync(ct);
        if (room is null || !room.Visible)
        {
            return GenericResponse<GuesthouseBookingDto>.NotFound("Комната не найдена");
        }
        if (dto.RoomsCount > room.Quantity)
        {
            return GenericResponse<GuesthouseBookingDto>.Conflict($"В доме всего {room.Quantity} таких комнат");
        }
        if (dto.GuestsCount > room.Capacity * dto.RoomsCount)
        {
            return GenericResponse<GuesthouseBookingDto>.Fail(
                $"Гостей больше, чем мест: {room.Capacity} × {dto.RoomsCount} = {room.Capacity * dto.RoomsCount}");
        }

        // ФТ-13.4: без сезонных коэффициентов и формулы раздела 5; округление до целого сомони.
        var subtotal = room.PricePerNight * nights * dto.RoomsCount;
        var discount = Money.Percent(subtotal, dto.ManualDiscountPercent);
        var total = Money.Round(subtotal) - discount;
        var prepaymentPercent = new PriceFormula(_pricing).PrepaymentPercentFor(dto.CheckIn.DayNumber - today.DayNumber);
        var now = clock.UtcNow;

        var booking = new GuesthouseBooking
        {
            Id = Guid.NewGuid(),
            ClientId = clientId,
            RoomId = room.Id,
            ManagerId = access.IsStaff ? access.UserId : null,
            CheckIn = dto.CheckIn,
            CheckOut = dto.CheckOut,
            Nights = nights,
            RoomsCount = dto.RoomsCount,
            GuestsCount = dto.GuestsCount,
            PricePerNight = room.PricePerNight,
            DiscountPercent = dto.ManualDiscountPercent,
            DiscountAmount = discount,
            TotalAmount = total,
            PrepaymentAmount = Money.Percent(total, prepaymentPercent),
            // Процент комиссии копируется в бронь (12.6) — изменение процента партнёра её не меняет.
            CommissionPercent = room.CommissionPercent,
            Status = BookingStatus.New,
            CreatedAt = now,
            // ФТ-13.7: комнаты в сезон нельзя долго держать без оплаты — 24 часа.
            ExpiresAt = now.AddHours(_booking.GuesthouseExpirationHours),
            Comment = dto.Comment
        };
        (booking.CommissionAmount, booking.PartnerAmount) = Commission.Split(total, booking.CommissionPercent);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.EnsureRoomNightsAsync(room.Id, dto.CheckIn, dto.CheckOut, ct);
        var quantity = room.Quantity;
        var rooms = dto.RoomsCount;
        for (var date = dto.CheckIn; date < dto.CheckOut; date = date.AddDays(1))
        {
            var night = date;
            var updated = await db.RoomNights
                .Where(n => n.RoomId == room.Id && n.Date == night && n.BookedCount + n.BlockedCount + rooms <= quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(n => n.BookedCount, n => n.BookedCount + rooms), ct);
            if (updated == 0)
            {
                await transaction.RollbackAsync(ct);
                logger.LogWarning("Нет свободных комнат {RoomId} на ночь {Date}: запрошено {Rooms}", room.Id, night, rooms);
                return GenericResponse<GuesthouseBookingDto>.Conflict($"{NoRooms} (нет мест на ночь {night:dd.MM.yyyy})");
            }
        }

        booking.Number = $"GH-{now.Year}-{await db.NextGuesthouseBookingNumberAsync(ct):D6}";
        db.GuesthouseBookings.Add(booking);
        AddHistory(booking, null, BookingStatus.New, "Бронь создана");
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Бронь гостевого дома {BookingNumber}: комната {RoomId}, {Nights} ноч. × {Rooms}, итого {Total}",
            booking.Number, room.Id, nights, rooms, total);
        await SendStatusEmailAsync(booking.Id, ct);
        return GenericResponse<GuesthouseBookingDto>.Created((await LoadAsync(booking.Id, ct))!, "Бронь создана");
    }

    public async Task<PagedResponse<GuesthouseBookingListItemDto>> GetListAsync(GuesthouseBookingFilter filter, CancellationToken ct)
    {
        var number = filter.Number?.Trim().ToUpperInvariant();
        var query = db.GuesthouseBookings.AsNoTracking()
            .WhereIf(filter.Status.HasValue, b => b.Status == filter.Status)
            .WhereIf(filter.GuesthouseId.HasValue, b => b.Room!.GuesthouseId == filter.GuesthouseId)
            .WhereIf(filter.ClientId.HasValue, b => b.ClientId == filter.ClientId)
            .WhereIf(filter.DateFrom.HasValue, b => b.CheckIn >= filter.DateFrom)
            .WhereIf(filter.DateTo.HasValue, b => b.CheckIn <= filter.DateTo)
            .WhereIf(!string.IsNullOrEmpty(number), b => b.Number.Contains(number!));
        return await PageAsync(query, filter, ct);
    }

    public async Task<PagedResponse<GuesthouseBookingListItemDto>> GetMyAsync(PagedFilter filter, CancellationToken ct)
    {
        var clientId = await access.CurrentClientIdAsync(ct) ?? Guid.Empty;
        return await PageAsync(db.GuesthouseBookings.AsNoTracking().Where(b => b.ClientId == clientId), filter, ct);
    }

    public async Task<GenericResponse<GuesthouseBookingDto>> GetByIdAsync(Guid id, CancellationToken ct)
    {
        if (!await IsVisibleAsync(id, ct))
        {
            return GenericResponse<GuesthouseBookingDto>.NotFound(NotFound);
        }
        return GenericResponse<GuesthouseBookingDto>.Ok((await LoadAsync(id, ct))!);
    }

    /// <summary>Оплата — как у туров (ФТ-7.3): ≥ 30% → Confirmed, 100% → Paid. Переплата — 409 атомарным UPDATE.</summary>
    public async Task<GenericResponse<GuesthouseBookingDto>> AddPaymentAsync(Guid id, CreatePaymentDto dto, CancellationToken ct)
    {
        var current = await db.GuesthouseBookings.AsNoTracking()
            .Where(b => b.Id == id)
            .Select(b => new { b.Status, b.TotalAmount, b.PaidAmount })
            .FirstOrDefaultAsync(ct);
        if (current is null)
        {
            return GenericResponse<GuesthouseBookingDto>.NotFound(NotFound);
        }
        if (current.Status is not (BookingStatus.New or BookingStatus.Confirmed))
        {
            return GenericResponse<GuesthouseBookingDto>.Conflict(
                $"Оплату можно внести только по брони в статусе New или Confirmed (сейчас {current.Status})");
        }
        var paidAt = dto.PaidAt?.ToUniversalTime() ?? clock.UtcNow;
        if (paidAt > clock.UtcNow.AddMinutes(5))
        {
            return GenericResponse<GuesthouseBookingDto>.Fail("Дата оплаты не может быть в будущем");
        }

        var amount = dto.Amount;
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var updated = await db.GuesthouseBookings
            .Where(b => b.Id == id && (b.Status == BookingStatus.New || b.Status == BookingStatus.Confirmed) &&
                        b.PaidAmount + amount <= b.TotalAmount)
            .ExecuteUpdateAsync(s => s.SetProperty(b => b.PaidAmount, b => b.PaidAmount + amount), ct);
        if (updated == 0)
        {
            await transaction.RollbackAsync(ct);
            return GenericResponse<GuesthouseBookingDto>.Conflict(
                $"Сумма оплат превышает стоимость брони: осталось оплатить {current.TotalAmount - current.PaidAmount:0.##}");
        }

        db.Payments.Add(new Payment
        {
            Id = Guid.NewGuid(),
            GuesthouseBookingId = id,
            Type = PaymentType.Payment,
            Method = dto.Method,
            Amount = amount,
            PaidAt = paidAt,
            UserId = access.UserId,
            Comment = dto.Comment
        });

        var booking = await db.GuesthouseBookings.FirstAsync(b => b.Id == id, ct);
        var before = booking.Status;
        if (booking.PaidAmount == booking.TotalAmount)
        {
            ChangeStatus(booking, BookingStatus.Paid, "Оплачено 100%", access.UserId);
        }
        else if (booking.Status == BookingStatus.New &&
                 booking.PaidAmount >= Money.Percent(booking.TotalAmount, _booking.ConfirmPaidPercent))
        {
            ChangeStatus(booking, BookingStatus.Confirmed, "Внесена предоплата", access.UserId);
        }
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Оплата {Amount} по брони {BookingNumber} принята, оплачено {Paid} из {Total}",
            amount, booking.Number, booking.PaidAmount, booking.TotalAmount);
        if (booking.Status != before)
        {
            await SendStatusEmailAsync(id, ct);
        }
        return GenericResponse<GuesthouseBookingDto>.Created((await LoadAsync(id, ct))!, "Оплата принята");
    }

    /// <summary>Предварительный расчёт отмены гостевого дома без записи в БД.</summary>
    public async Task<GenericResponse<CancelBookingResultDto>> PreviewCancelAsync(Guid id, CancellationToken ct)
    {
        if (!await IsVisibleAsync(id, ct))
            return GenericResponse<CancelBookingResultDto>.NotFound(NotFound);
        var booking = await db.GuesthouseBookings.AsNoTracking().FirstAsync(b => b.Id == id, ct);
        if (!BookingStateMachine.CanTransition(booking.Status, BookingStatus.Cancelled))
            return GenericResponse<CancelBookingResultDto>.Conflict($"Бронь в статусе {booking.Status} отменить нельзя");
        var daysBefore = booking.CheckIn.DayNumber - clock.Today.DayNumber;
        var result = _penalties.Calculate(PenaltyKind.Guesthouse, daysBefore, booking.TotalAmount,
            booking.PaidAmount, noPenalty: booking.Status == BookingStatus.New);
        return GenericResponse<CancelBookingResultDto>.Ok(new CancelBookingResultDto
        {
            Id = booking.Id,
            Number = booking.Number,
            Status = booking.Status,
            DaysBeforeStart = daysBefore,
            PenaltyPercent = result.Percent,
            PenaltyAmount = result.Penalty,
            PaidAmount = booking.PaidAmount,
            RefundAmount = result.Refund
        });
    }

    /// <summary>ФТ-13.8: штраф по дням до заезда (Penalties:Guesthouse); New — без штрафа; комнаты возвращаются.</summary>
    public async Task<GenericResponse<CancelBookingResultDto>> CancelAsync(Guid id, CancelBookingDto dto, CancellationToken ct)
    {
        if (!await IsVisibleAsync(id, ct))
        {
            return GenericResponse<CancelBookingResultDto>.NotFound(NotFound);
        }
        var booking = await db.GuesthouseBookings.Include(b => b.Payments).FirstAsync(b => b.Id == id, ct);
        if (!BookingStateMachine.CanTransition(booking.Status, BookingStatus.Cancelled))
        {
            return GenericResponse<CancelBookingResultDto>.Conflict($"Бронь в статусе {booking.Status} отменить нельзя");
        }

        var daysBefore = booking.CheckIn.DayNumber - clock.Today.DayNumber;
        var result = _penalties.Calculate(PenaltyKind.Guesthouse, daysBefore, booking.TotalAmount, booking.PaidAmount,
            noPenalty: booking.Status == BookingStatus.New);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var who = access.IsStaff ? "менеджером" : "клиентом";
        ChangeStatus(booking, BookingStatus.Cancelled, $"Отмена {who}: штраф {result.Percent}% = {result.Penalty}, возврат {result.Refund}", access.UserId);
        booking.PenaltyAmount = result.Penalty;
        (booking.CommissionAmount, booking.PartnerAmount) = Commission.Split(result.Penalty, booking.CommissionPercent);
        booking.CancelReason = dto.Reason;
        if (result.Refund > 0)
        {
            var method = booking.Payments.Where(p => p.Type == PaymentType.Payment)
                .OrderByDescending(p => p.PaidAt).Select(p => (PaymentMethod?)p.Method).FirstOrDefault() ?? PaymentMethod.Cash;
            db.Payments.Add(new Payment
            {
                Id = Guid.NewGuid(),
                GuesthouseBookingId = booking.Id,
                Type = PaymentType.Refund,
                Method = method,
                Amount = result.Refund,
                PaidAt = clock.UtcNow,
                UserId = access.UserId,
                Comment = "Возврат при отмене брони"
            });
        }
        await ReleaseNightsAsync(booking.RoomId, booking.CheckIn, booking.CheckOut, booking.RoomsCount, ct);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        logger.LogInformation("Бронь {BookingNumber} отменена {Who}: за {Days} дн., штраф {Penalty}, возврат {Refund}",
            booking.Number, who, daysBefore, result.Penalty, result.Refund);
        await SendStatusEmailAsync(booking.Id, ct);
        return GenericResponse<CancelBookingResultDto>.Ok(new CancelBookingResultDto
        {
            Id = booking.Id,
            Number = booking.Number,
            Status = booking.Status,
            DaysBeforeStart = daysBefore,
            PenaltyPercent = result.Percent,
            PenaltyAmount = result.Penalty,
            PaidAmount = booking.PaidAmount,
            RefundAmount = result.Refund
        }, "Бронь отменена");
    }

    /// <summary>ФТ-13.7: New с истёкшим ExpiresAt (24 ч) → Expired, комнаты возвращаются. Условный UPDATE по статусу.</summary>
    public async Task<int> ExpireOverdueAsync(CancellationToken ct)
    {
        var now = clock.UtcNow;
        var overdue = await db.GuesthouseBookings.AsNoTracking()
            .Where(b => b.Status == BookingStatus.New && b.ExpiresAt < now)
            .Select(b => new { b.Id, b.Number, b.RoomId, b.CheckIn, b.CheckOut, b.RoomsCount })
            .ToListAsync(ct);

        var count = 0;
        foreach (var b in overdue)
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var updated = await db.GuesthouseBookings
                .Where(x => x.Id == b.Id && x.Status == BookingStatus.New && x.ExpiresAt < now)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.Status, BookingStatus.Expired).SetProperty(x => x.CancelledAt, now), ct);
            if (updated == 0)
            {
                await transaction.RollbackAsync(ct);
                continue;
            }
            await ReleaseNightsAsync(b.RoomId, b.CheckIn, b.CheckOut, b.RoomsCount, ct);
            db.BookingStatusHistory.Add(History(b.Id, BookingStatus.New, BookingStatus.Expired, now, null, "Предоплата не внесена за 24 часа"));
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            logger.LogInformation("Бронь {BookingNumber} аннулирована: срок предоплаты истёк", b.Number);
            count++;
        }
        return count;
    }

    /// <summary>ФТ-13.9: Paid после CheckOut → Completed.</summary>
    public async Task<int> CompleteFinishedAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var now = clock.UtcNow;
        var finished = await db.GuesthouseBookings.AsNoTracking()
            .Where(b => b.Status == BookingStatus.Paid && b.CheckOut < today)
            .Select(b => b.Id)
            .ToListAsync(ct);
        var count = 0;
        foreach (var id in finished)
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var updated = await db.GuesthouseBookings
                .Where(b => b.Id == id && b.Status == BookingStatus.Paid)
                .ExecuteUpdateAsync(s => s.SetProperty(b => b.Status, BookingStatus.Completed), ct);
            if (updated == 0)
            {
                await transaction.RollbackAsync(ct);
                continue;
            }
            db.BookingStatusHistory.Add(History(id, BookingStatus.Paid, BookingStatus.Completed, now, null, "Проживание завершено"));
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            count++;
        }
        return count;
    }

    private async Task ReleaseNightsAsync(Guid roomId, DateOnly checkIn, DateOnly checkOut, int rooms, CancellationToken ct) =>
        await db.RoomNights
            .Where(n => n.RoomId == roomId && n.Date >= checkIn && n.Date < checkOut)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.BookedCount, n => n.BookedCount - rooms > 0 ? n.BookedCount - rooms : 0), ct);

    private async Task<bool> IsVisibleAsync(Guid id, CancellationToken ct)
    {
        if (access.IsStaff)
        {
            return await db.GuesthouseBookings.AnyAsync(b => b.Id == id, ct);
        }
        var clientId = await access.CurrentClientIdAsync(ct);
        return clientId is not null && await db.GuesthouseBookings.AnyAsync(b => b.Id == id && b.ClientId == clientId, ct);
    }

    private async Task<PagedResponse<GuesthouseBookingListItemDto>> PageAsync(IQueryable<GuesthouseBooking> query, PagedFilter filter, CancellationToken ct)
    {
        var total = await query.CountAsync(ct);
        var ordered = filter.SortBy?.ToLowerInvariant() switch
        {
            "checkin" => query.OrderByDir(b => b.CheckIn, filter.SortDesc),
            "total" => query.OrderByDir(b => b.TotalAmount, filter.SortDesc),
            _ => query.OrderByDir(b => b.CreatedAt, !filter.SortDesc)
        };
        var items = await ordered.ThenBy(b => b.Id).Page(filter)
            .Select(b => new GuesthouseBookingListItemDto
            {
                Id = b.Id,
                Number = b.Number,
                Status = b.Status,
                ClientName = b.Client!.LastName + " " + b.Client.FirstName,
                GuesthouseName = b.Room!.Guesthouse!.Name,
                RoomName = b.Room.Name,
                CheckIn = b.CheckIn,
                CheckOut = b.CheckOut,
                RoomsCount = b.RoomsCount,
                TotalAmount = b.TotalAmount,
                PaidAmount = b.PaidAmount,
                CreatedAt = b.CreatedAt
            })
            .ToListAsync(ct);
        return PagedResponse<GuesthouseBookingListItemDto>.Create(items, total, filter);
    }

    private async Task<GuesthouseBookingDto?> LoadAsync(Guid id, CancellationToken ct)
    {
        var dto = await db.GuesthouseBookings.AsNoTracking()
            .Where(b => b.Id == id)
            .Select(b => new GuesthouseBookingDto
            {
                Id = b.Id,
                Number = b.Number,
                Status = b.Status,
                ClientId = b.ClientId,
                ClientName = b.Client!.LastName + " " + b.Client.FirstName,
                GuesthouseId = b.Room!.GuesthouseId,
                GuesthouseName = b.Room.Guesthouse!.Name,
                Address = b.Room.Guesthouse.Address,
                Latitude = b.Room.Guesthouse.Latitude,
                Longitude = b.Room.Guesthouse.Longitude,
                RoomId = b.RoomId,
                RoomName = b.Room.Name,
                CheckIn = b.CheckIn,
                CheckOut = b.CheckOut,
                Nights = b.Nights,
                RoomsCount = b.RoomsCount,
                GuestsCount = b.GuestsCount,
                PricePerNight = b.PricePerNight,
                DiscountPercent = b.DiscountPercent,
                DiscountAmount = b.DiscountAmount,
                TotalAmount = b.TotalAmount,
                PrepaymentAmount = b.PrepaymentAmount,
                PaidAmount = b.PaidAmount,
                PenaltyAmount = b.PenaltyAmount,
                CommissionPercent = b.CommissionPercent,
                CommissionAmount = b.CommissionAmount,
                PartnerAmount = b.PartnerAmount,
                Phone = b.Room.Guesthouse.Phone ?? b.Room.Guesthouse.Partner!.Phone,
                ExpiresAt = b.ExpiresAt,
                CreatedAt = b.CreatedAt,
                ConfirmedAt = b.ConfirmedAt,
                CancelledAt = b.CancelledAt,
                CancelReason = b.CancelReason,
                Comment = b.Comment,
                Payments = b.Payments.OrderBy(p => p.PaidAt).Select(p => new PaymentDto
                {
                    Id = p.Id, Type = p.Type, Method = p.Method, Amount = p.Amount, PaidAt = p.PaidAt, Comment = p.Comment,
                    UserName = db.Users.Where(u => u.Id == p.UserId).Select(u => u.FullName).FirstOrDefault()
                }).ToList(),
                History = b.History.OrderBy(h => h.ChangedAt).Select(h => new StatusHistoryDto
                {
                    FromStatus = h.FromStatus, ToStatus = h.ToStatus, ChangedAt = h.ChangedAt, UserId = h.UserId, Comment = h.Comment,
                    UserName = db.Users.Where(u => u.Id == h.UserId).Select(u => u.FullName).FirstOrDefault()
                }).ToList()
            })
            .FirstOrDefaultAsync(ct);
        if (dto is null)
        {
            return null;
        }

        dto.DebtAmount = dto.Status is BookingStatus.New or BookingStatus.Confirmed or BookingStatus.Paid ? dto.TotalAmount - dto.PaidAmount : 0;
        // ФТ-13.3: телефон дома — после оплаты; сотрудник видит всегда.
        dto.Phone = access.IsStaff || dto.Status is BookingStatus.Paid or BookingStatus.Completed
            ? (dto.Phone is null ? null : phones.Format(dto.Phone))
            : null;
        if (!access.IsStaff)
        {
            dto.CommissionPercent = null;
            dto.CommissionAmount = null;
            dto.PartnerAmount = null;
        }
        return dto;
    }

    private void ChangeStatus(GuesthouseBooking booking, BookingStatus to, string comment, Guid? userId)
    {
        var from = booking.Status;
        var now = clock.UtcNow;
        booking.Status = to;
        if (to == BookingStatus.Confirmed || (to == BookingStatus.Paid && booking.ConfirmedAt is null))
        {
            booking.ConfirmedAt = now;
        }
        if (to is BookingStatus.Cancelled or BookingStatus.Expired)
        {
            booking.CancelledAt = now;
        }
        db.BookingStatusHistory.Add(History(booking.Id, from, to, now, userId, comment));
        logger.LogInformation("Бронь {BookingNumber}: статус {From} → {To}", booking.Number, from, to);
    }

    private void AddHistory(GuesthouseBooking booking, BookingStatus? from, BookingStatus to, string comment) =>
        db.BookingStatusHistory.Add(History(booking.Id, from, to, booking.CreatedAt, access.UserId, comment));

    private static BookingStatusHistory History(Guid bookingId, BookingStatus? from, BookingStatus to, DateTime at, Guid? userId, string comment) =>
        new()
        {
            Id = Guid.NewGuid(),
            GuesthouseBookingId = bookingId,
            FromStatus = from,
            ToStatus = to,
            ChangedAt = at,
            UserId = userId,
            Comment = comment
        };

    private async Task SendStatusEmailAsync(Guid id, CancellationToken ct)
    {
        var b = await db.GuesthouseBookings.AsNoTracking()
            .Where(x => x.Id == id)
            .Select(x => new
            {
                x.Status, x.Number, x.TotalAmount, x.PaidAmount, x.PrepaymentAmount, x.PenaltyAmount, x.ExpiresAt, x.CancelReason,
                x.CheckIn, x.CheckOut, x.Client!.Email, ClientName = x.Client.FirstName + " " + x.Client.LastName, x.Client.PreferredLanguage,
                House = x.Client.PreferredLanguage == AppLanguage.Tajik && x.Room!.Guesthouse!.NameTg != null
                    ? x.Room!.Guesthouse!.NameTg : x.Client.PreferredLanguage == AppLanguage.English && x.Room!.Guesthouse!.NameEn != null
                    ? x.Room!.Guesthouse!.NameEn : x.Room!.Guesthouse!.Name,
                Room = x.Client.PreferredLanguage == AppLanguage.Tajik && x.Room.NameTg != null ? x.Room.NameTg
                    : x.Client.PreferredLanguage == AppLanguage.English && x.Room.NameEn != null ? x.Room.NameEn : x.Room.Name,
                x.Room.Guesthouse.Address,
                Phone = x.Room.Guesthouse.Phone ?? x.Room.Guesthouse.Partner!.Phone
            })
            .FirstOrDefaultAsync(ct);
        if (b is null)
        {
            return;
        }
        var info = new BookingEmailInfo(b.Email, b.ClientName, b.Number, $"{b.House}, {b.Room}", b.CheckIn, b.CheckOut,
            b.TotalAmount, b.PaidAmount, b.PrepaymentAmount, b.ExpiresAt, IsGuesthouse: true, Language: b.PreferredLanguage);
        switch (b.Status)
        {
            case BookingStatus.New:
                await notifications.BookingCreatedAsync(info, ct);
                break;
            case BookingStatus.Confirmed:
                await notifications.BookingConfirmedAsync(info, ct);
                break;
            case BookingStatus.Paid:
                var phone = b.Phone is null ? "—" : phones.Format(b.Phone);
                await notifications.BookingPaidAsync(info, info.IsEnglish
                    ? $"Address: {b.Address ?? "please ask the host"}. Host phone: {phone}."
                    : info.IsTajik ? $"Суроға: {b.Address ?? "аз соҳибхона пурсед"}. Телефони соҳибхона: {phone}."
                    : $"Адрес: {b.Address ?? "уточните у хозяина"}. Телефон хозяина: {phone}.", ct);
                break;
            case BookingStatus.Cancelled:
                await notifications.BookingCancelledAsync(info, b.PenaltyAmount, Math.Max(b.PaidAmount - b.PenaltyAmount, 0),
                    b.CancelReason ?? "—", ct);
                break;
        }
    }
}
