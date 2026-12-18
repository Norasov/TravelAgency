using TravelAgency.Application.Common.Filters;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Bookings;
using TravelAgency.Application.Features.Departures;
using TravelAgency.Domain.Entities;
using TravelAgency.Domain.Enums;

namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Оформление и изменение брони.</summary>
public interface IBookingService
{
    Task<GenericResponse<BookingDto>> CreateAsync(CreateBookingDto dto, CancellationToken ct);
    Task<GenericResponse<BookingDto>> UpdateAsync(Guid id, UpdateBookingDto dto, CancellationToken ct);
}

/// <summary>Чтение броней с учётом прав: сотрудник видит все, клиент — только свои (чужая — 404).</summary>
public interface IBookingQueryService
{
    Task<PagedResponse<BookingListItemDto>> GetListAsync(BookingFilter filter, CancellationToken ct);
    Task<PagedResponse<BookingListItemDto>> GetMyAsync(PagedFilter filter, CancellationToken ct);
    Task<GenericResponse<BookingDto>> GetByIdAsync(Guid id, CancellationToken ct);
}

public interface ITouristService
{
    Task<GenericResponse<BookingDto>> UpdateTouristsAsync(Guid bookingId, UpdateTouristsDto dto, CancellationToken ct);
}

public interface IPaymentService
{
    Task<GenericResponse<BookingDto>> AddPaymentAsync(Guid bookingId, CreatePaymentDto dto, CancellationToken ct);
}

public interface IBookingCancellationService
{
    Task<GenericResponse<CancelBookingResultDto>> PreviewCancelAsync(Guid bookingId, CancellationToken ct);
    Task<GenericResponse<CancelBookingResultDto>> CancelBookingAsync(Guid bookingId, CancelBookingDto dto, CancellationToken ct);
    /// <summary>ФТ-4.6: отмена выезда — все активные брони → Cancelled без штрафа, полный возврат, письма.</summary>
    Task<GenericResponse<DepartureDto>> CancelDepartureAsync(Guid departureId, CancelDepartureDto dto, CancellationToken ct);
    /// <summary>Отмена выезда системой (фоновая задача, недобор группы) — без проверки прав.</summary>
    Task<int> CancelDepartureBySystemAsync(Guid departureId, string reason, CancellationToken ct);
}

/// <summary>Права на брони: всё — только из токена.</summary>
public interface IBookingAccess
{
    bool IsStaff { get; }
    Guid? UserId { get; }
    /// <summary>Карточка клиента текущего пользователя (роль Client), иначе null.</summary>
    Task<Guid?> CurrentClientIdAsync(CancellationToken ct);
    /// <summary>Брони, которые видит текущий пользователь.</summary>
    Task<IQueryable<Booking>> VisibleBookingsAsync(CancellationToken ct);
}

/// <summary>Общие шаги жизненного цикла брони: места, статусы с историей, письма.</summary>
public interface IBookingWorkflow
{
    /// <summary>Атомарный резерв: UPDATE ... WHERE ReservedSeats + n &lt;= TotalSeats AND Status = Open (6.1 п.2).</summary>
    Task<bool> ReserveSeatsAsync(Guid departureId, int seats, CancellationToken ct);
    Task ReleaseSeatsAsync(Guid departureId, int seats, CancellationToken ct);
    /// <summary>Смена статуса по графу 6 с записью в историю и лог. false — переход запрещён.</summary>
    bool ChangeStatus(Booking booking, BookingStatus to, string? comment, Guid? userId);
    /// <summary>Письмо клиенту о текущем статусе брони (после фиксации транзакции).</summary>
    Task SendStatusEmailAsync(Guid bookingId, CancellationToken ct);
}
