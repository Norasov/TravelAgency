namespace TravelAgency.Application.Common.Filters;

/// <summary>
/// Базовый фильтр списков (7.1): pageNumber от 1, pageSize 1–100, по умолчанию 20.
/// Значения вне диапазона приводятся к допустимым.
/// </summary>
public class PagedFilter
{
    public const int DefaultPageSize = 20;
    public const int MaxPageSize = 100;

    public int PageNumber { get; set; } = 1;
    public int PageSize { get; set; } = DefaultPageSize;

    /// <summary>Поле сортировки (своё для каждого списка).</summary>
    public string? SortBy { get; set; }
    public bool SortDesc { get; set; }

    internal int Page => PageNumber < 1 ? 1 : PageNumber;
    internal int Size => PageSize < 1 ? DefaultPageSize : Math.Min(PageSize, MaxPageSize);
    internal int Skip => (Page - 1) * Size;
}
