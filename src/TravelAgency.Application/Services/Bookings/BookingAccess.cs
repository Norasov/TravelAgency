using Microsoft.EntityFrameworkCore;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Identity;
using TravelAgency.Domain.Entities;

namespace TravelAgency.Application.Services.Bookings;

public class BookingAccess(IAppDbContext db, ICurrentUser currentUser) : IBookingAccess
{
    private Guid? _clientId;
    private bool _clientResolved;

    public bool IsStaff => currentUser.IsStaff;

    public Guid? UserId => currentUser.UserId;

    public async Task<Guid?> CurrentClientIdAsync(CancellationToken ct)
    {
        if (!_clientResolved)
        {
            // ClientId — из claim токена; карточка должна принадлежать этому пользователю и не быть удалённой.
            _clientId = currentUser.ClientId is { } claimed && currentUser.UserId is { } userId
                ? await db.Clients.Where(c => c.Id == claimed && c.UserId == userId).Select(c => (Guid?)c.Id).FirstOrDefaultAsync(ct)
                : null;
            _clientResolved = true;
        }
        return _clientId;
    }

    /// <summary>
    /// Сотрудник видит все брони (включая брони мягко удалённых клиентов), клиент — только свои.
    /// Остальные не видят ничего: чужая бронь отдаётся как 404 (ФТ-9.3).
    /// </summary>
    public async Task<IQueryable<Booking>> VisibleBookingsAsync(CancellationToken ct)
    {
        var all = db.Bookings.IgnoreQueryFilters();
        if (currentUser.IsStaff)
        {
            return all;
        }
        var clientId = await CurrentClientIdAsync(ct);
        return clientId is null ? all.Where(_ => false) : all.Where(b => b.ClientId == clientId);
    }
}
