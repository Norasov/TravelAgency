using TravelAgency.Application.Common.Responses;
using TravelAgency.Application.Features.Reports;

namespace TravelAgency.Application.Abstractions.Services;

/// <summary>Отчёты 4.8: LINQ на стороне БД (GroupBy, Join, GroupJoin, Sum, Count), без загрузки строк в память.</summary>
public interface IReportService
{
    Task<GenericResponse<SalesReportDto>> GetSalesAsync(ReportPeriod period, CancellationToken ct);
    Task<GenericResponse<TopReportDto>> GetTopAsync(ReportPeriod period, CancellationToken ct);
    Task<GenericResponse<List<ManagerSalesDto>>> GetManagersAsync(ReportPeriod period, CancellationToken ct);
    Task<GenericResponse<List<OccupancyDto>>> GetOccupancyAsync(OccupancyQuery query, CancellationToken ct);
    Task<GenericResponse<List<DebtorDto>>> GetDebtorsAsync(CancellationToken ct);
    Task<GenericResponse<List<PartnerReportItemDto>>> GetPartnersAsync(ReportPeriod period, CancellationToken ct);
    Task<GenericResponse<GuesthouseOccupancyReportDto>> GetGuesthouseOccupancyAsync(ReportPeriod period, CancellationToken ct);
    Task<GenericResponse<DomesticReportDto>> GetDomesticAsync(ReportPeriod period, CancellationToken ct);
}
