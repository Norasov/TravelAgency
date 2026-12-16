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
}
