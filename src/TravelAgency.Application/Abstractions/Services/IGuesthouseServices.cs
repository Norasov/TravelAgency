using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Guesthouses;
using TravelAgency.Application.Features.Tours;

namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Гостевые дома, комнаты, календарь (12.5).</summary>
public interface IGuesthouseService
{
    Task<PagedResponse<PendingModerationItemDto>> GetPendingAsync(PagedFilter filter, CancellationToken ct);
    Task<PagedResponse<GuesthouseListItemDto>> GetCatalogAsync(GuesthouseFilter filter, CancellationToken ct);
    Task<GenericResponse<GuesthouseDto>> GetByIdAsync(Guid id, DateOnly? checkIn, DateOnly? checkOut, CancellationToken ct);
    Task<GenericResponse<GuesthouseDto>> CreateAsync(CreateGuesthouseDto dto, CancellationToken ct);
    Task<GenericResponse<GuesthouseDto>> UpdateAsync(Guid id, UpdateGuesthouseDto dto, CancellationToken ct);
    Task<GenericResponse> DeleteAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<GuesthouseDto>> ModerateAsync(Guid id, ModerationDto dto, CancellationToken ct);
    Task<GenericResponse<List<PartnerGuesthouseDto>>> GetMyAsync(CancellationToken ct);
    Task<GenericResponse<GuesthouseRoomDto>> AddRoomAsync(Guid guesthouseId, CreateRoomDto dto, CancellationToken ct);
    Task<GenericResponse<GuesthouseRoomDto>> UpdateRoomAsync(Guid guesthouseId, Guid roomId, UpdateRoomDto dto, CancellationToken ct);
    Task<GenericResponse> DeleteRoomAsync(Guid guesthouseId, Guid roomId, CancellationToken ct);
    Task<GenericResponse<List<RoomCalendarDto>>> GetCalendarAsync(Guid guesthouseId, DateOnly? from, DateOnly? to, CancellationToken ct);
    Task<GenericResponse<RoomCalendarDto>> BlockDatesAsync(Guid roomId, BlockDatesDto dto, CancellationToken ct);
}

/// <summary>Брони гостевых домов (12.5): создание, оплаты, отмена, фоновые переходы.</summary>
public interface IGuesthouseBookingService
{
    Task<GenericResponse<GuesthouseBookingDto>> CreateAsync(CreateGuesthouseBookingDto dto, CancellationToken ct);
    Task<PagedResponse<GuesthouseBookingListItemDto>> GetListAsync(GuesthouseBookingFilter filter, CancellationToken ct);
    Task<PagedResponse<GuesthouseBookingListItemDto>> GetMyAsync(PagedFilter filter, CancellationToken ct);
    Task<GenericResponse<GuesthouseBookingDto>> GetByIdAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<GuesthouseBookingDto>> AddPaymentAsync(Guid id, CreatePaymentDto dto, CancellationToken ct);
    Task<GenericResponse<CancelBookingResultDto>> PreviewCancelAsync(Guid id, CancellationToken ct);
    Task<GenericResponse<CancelBookingResultDto>> CancelAsync(Guid id, CancelBookingDto dto, CancellationToken ct);
    Task<int> ExpireOverdueAsync(CancellationToken ct);
    Task<int> CompleteFinishedAsync(CancellationToken ct);
}

/// <summary>Курсы валют и ориентировочные цены (ФТ-14.5, ФТ-14.6).</summary>
public interface ICurrencyService
{
    Task<GenericResponse<List<Features.Currencies.CurrencyDto>>> GetAllAsync(CancellationToken ct);
    Task<GenericResponse<Features.Currencies.CurrencyDto>> UpdateRateAsync(string code, Features.Currencies.UpdateRateDto dto, CancellationToken ct);
    /// <summary>Курсы валют показа и валюта показа текущего пользователя.</summary>
    Task<Common.ApproxPricer> GetPricerAsync(CancellationToken ct);
    /// <summary>Warning в лог и письмо Admin, если курс старше Currency:MaxRateAgeHours. Расчёт не прерывается.</summary>
    Task WarnIfStaleAsync(string code, DateTime updatedAt, CancellationToken ct);
}

/// <summary>Выплаты партнёрам (12.6).</summary>
public interface IPayoutService
{
    /// <summary>PartnerPayoutJob: выплаты за прошлый месяц; уже созданные не дублируются.</summary>
    Task<int> CreateForPreviousMonthAsync(CancellationToken ct);
    Task<int> CreateForPeriodAsync(DateOnly from, DateOnly to, CancellationToken ct);
    Task<PagedResponse<Features.Payouts.PartnerPayoutDto>> GetListAsync(Features.Payouts.PayoutFilter filter, CancellationToken ct);
    Task<PagedResponse<Features.Payouts.PartnerPayoutDto>> GetMyAsync(PagedFilter filter, CancellationToken ct);
    Task<GenericResponse<Features.Payouts.PartnerPayoutDto>> MarkPaidAsync(Guid id, CancellationToken ct);
}
