using Asp.Versioning;
using Microsoft.AspNetCore.Authorization;
using TravelAgency.Application.Identity;
using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Abstractions.Services;
using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Reports;

namespace TravelAgency.WebApi.Controllers;

/// <summary>Отчёты агентства (Manager, Admin).</summary>
[Authorize(Policy = Policies.ActiveStaffOnly)]
[ApiVersion("1.0")]
[Route("api/v{version:apiVersion}/reports")]
public class ReportsController(IReportService reports) : ApiControllerBase
{
    /// <summary>Продажи за период: брони, туристы, выручка, отмены, полученные оплаты.</summary>
    [Authorize(Roles = Roles.Admin)]
    [HttpGet("sales")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<SalesReportDto>>> Sales([FromQuery] ReportPeriod period, CancellationToken ct) =>
        Reply(await reports.GetSalesAsync(period, ct));

    /// <summary>Топ-10 направлений и туров по числу броней и по выручке.</summary>
    [Authorize(Roles = Roles.Admin)]
    [HttpGet("top-destinations")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<TopReportDto>>> Top([FromQuery] ReportPeriod period, CancellationToken ct) =>
        Reply(await reports.GetTopAsync(period, ct));

    /// <summary>Продажи по менеджерам (Admin).</summary>
    [Authorize(Roles = Roles.Admin)]
    [HttpGet("managers")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(GenericResponse), StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<GenericResponse<List<ManagerSalesDto>>>> Managers([FromQuery] ReportPeriod period, CancellationToken ct) =>
        Reply(await reports.GetManagersAsync(period, ct));

    /// <summary>Загрузка выездов на ближайшие N дней.</summary>
    [HttpGet("occupancy")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<List<OccupancyDto>>>> Occupancy([FromQuery] OccupancyQuery query, CancellationToken ct) =>
        Reply(await reports.GetOccupancyAsync(query, ct));

    /// <summary>Должники: до выезда меньше 14 дней, оплата не 100%.</summary>
    [HttpGet("debtors")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<List<DebtorDto>>>> Debtors(CancellationToken ct) =>
        Reply(await reports.GetDebtorsAsync(ct));

    /// <summary>ФТ-8.6. Партнёры за период: брони, выручка, комиссия агентства, к выплате (партнёр без продаж — с нулями).</summary>
    [Authorize(Roles = Roles.Admin)]
    [HttpGet("partners")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<List<PartnerReportItemDto>>>> Partners([FromQuery] ReportPeriod period, CancellationToken ct) =>
        Reply(await reports.GetPartnersAsync(period, ct));

    /// <summary>ФТ-8.7. Загрузка гостевых домов: доля занятых комнато-ночей по домам и направлениям (по умолчанию 30 дней вперёд).</summary>
    [HttpGet("guesthouse-occupancy")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<GuesthouseOccupancyReportDto>>> GuesthouseOccupancy([FromQuery] ReportPeriod period,
        CancellationToken ct) =>
        Reply(await reports.GetGuesthouseOccupancyAsync(period, ct));

    /// <summary>ФТ-8.8. Внутренний и выездной туризм по месяцам и доля иностранных клиентов (PreferredLanguage = en).</summary>
    [Authorize(Roles = Roles.Admin)]
    [HttpGet("domestic")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<ActionResult<GenericResponse<DomesticReportDto>>> Domestic([FromQuery] ReportPeriod period, CancellationToken ct) =>
        Reply(await reports.GetDomesticAsync(period, ct));
}
