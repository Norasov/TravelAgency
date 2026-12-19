using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Partners;
using TravelAgency.Application.Features.Tours;
using TravelAgency.Application.Identity;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Партнёры: анкеты (Admin) и кабинет партнёра (/partners/me). PartnerId — только из токена.</summary>
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/partners")]
public class PartnersController(IPartnerService partners, ITourService tours, IGuesthouseService guesthouses, IPayoutService payouts)
    : ApiControllerBase
{
    /// <summary>Публичная анкета одобренного партнёра и его опубликованные объекты; без телефона и реквизитов.</summary>
    [AllowAnonymous]
    [HttpGet("{id:guid}/public")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<PublicPartnerDto>>> GetPublic(Guid id, CancellationToken ct) =>
        Reply(await partners.GetPublicAsync(id, ct));

    /// <summary>Список партнёров с фильтром по статусу и типу (Admin).</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpGet]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<PartnerDto>>> GetList([FromQuery] PartnerFilter filter, CancellationToken ct) =>
        Reply(await partners.GetListAsync(filter, ct));

    /// <summary>Одобрить или заблокировать партнёра, задать процент комиссии 0–30 (Admin).</summary>
    [Authorize(Policy = Policies.ActiveStaffOnly, Roles = Roles.Admin)]
    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<GenericResponse<PartnerDto>>> ChangeStatus(Guid id, ChangePartnerStatusDto dto, CancellationToken ct) =>
        Reply(await partners.ChangeStatusAsync(id, dto, ct));

    /// <summary>Свой профиль (партнёр в любом статусе, кроме заблокированного).</summary>
    [Authorize(Roles = Roles.Partner)]
    [HttpGet("me")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<PartnerDto>>> GetMe(CancellationToken ct) =>
        Reply(await partners.GetMeAsync(ct));

    /// <summary>Показатели и короткие списки рабочего стола одобренного партнёра.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpGet("me/dashboard")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<Application.Features.Dashboard.PartnerDashboardDto>>> Dashboard(
        [FromServices] IDashboardService dashboards, CancellationToken ct) =>
        Reply(await dashboards.GetPartnerAsync(ct));

    /// <summary>Изменить свой профиль: название, телефон, регион, реквизиты для выплат.</summary>
    [Authorize(Roles = Roles.Partner)]
    [HttpPut("me")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<PartnerDto>>> UpdateMe(UpdatePartnerProfileDto dto, CancellationToken ct) =>
        Reply(await partners.UpdateMeAsync(dto, ct));

    /// <summary>Свои туры со статусом модерации.</summary>
    [Authorize(Roles = Roles.Partner)]
    [HttpGet("me/tours")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<List<PartnerTourDto>>>> GetMyTours(CancellationToken ct) =>
        Reply(await tours.GetMyToursAsync(ct));

    /// <summary>Свои выплаты: Pending — ждёт перевода, Paid — переведена.</summary>
    [Authorize(Roles = Roles.Partner)]
    [HttpGet("me/payouts")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<Application.Features.Payouts.PartnerPayoutDto>>> GetMyPayouts(
        [FromQuery] Application.Common.Filters.PagedFilter filter, CancellationToken ct) =>
        Reply(await payouts.GetMyAsync(filter, ct));

    /// <summary>Свои гостевые дома со статусом модерации.</summary>
    [Authorize(Roles = Roles.Partner)]
    [HttpGet("me/guesthouses")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<List<Application.Features.Guesthouses.PartnerGuesthouseDto>>>> GetMyGuesthouses(CancellationToken ct) =>
        Reply(await guesthouses.GetMyAsync(ct));

    /// <summary>Брони на свои туры и дома: ФИО туристов и телефон клиента, без паспортных данных.</summary>
    [Authorize(Policy = Policies.ApprovedPartnerOnly)]
    [HttpGet("me/bookings")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResponse<PartnerBookingDto>>> GetMyBookings([FromQuery] PartnerBookingFilter filter, CancellationToken ct) =>
        Reply(await partners.GetMyBookingsAsync(filter, ct));
}
