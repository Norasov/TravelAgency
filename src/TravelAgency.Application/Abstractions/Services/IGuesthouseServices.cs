using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Guesthouses;
using TravelAgency.Application.Features.Tours;

namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Гостевые дома, комнаты, календарь (12.5).</summary>
public interface IGuesthouseService
{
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
    Task<GenericResponse<CancelBookingResultDto>> CancelAsync(Guid id, CancelBookingDto dto, CancellationToken ct);
    Task<int> ExpireOverdueAsync(CancellationToken ct);
    Task<int> CompleteFinishedAsync(CancellationToken ct);
}
