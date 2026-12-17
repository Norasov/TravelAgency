using System.Text.Json.Serialization;
using TravelAgency.Application.Common.Filters;

namespace TravelAgency.Application.Common.Responses;

/// <summary>Списки: тот же конверт плюс pageNumber, pageSize, totalRecords, totalPages (7.1).</summary>
public class PagedResponse<T> : GenericResponse<List<T>>
{
    [JsonPropertyOrder(1)] public int PageNumber { get; init; }
    [JsonPropertyOrder(2)] public int PageSize { get; init; }
    [JsonPropertyOrder(3)] public int TotalRecords { get; init; }
    [JsonPropertyOrder(4)] public int TotalPages { get; init; }

    public static PagedResponse<T> Create(List<T> items, int totalRecords, PagedFilter filter, string message = "Успешно") =>
        new()
        {
            Success = true,
            Code = 200,
            Message = message,
            Data = items,
            PageNumber = filter.Page,
            PageSize = filter.Size,
            TotalRecords = totalRecords,
            TotalPages = (int)Math.Ceiling(totalRecords / (double)filter.Size)
        };

    /// <summary>Ошибка в параметрах списка (например, неверный диапазон дат).</summary>
    public static PagedResponse<T> Invalid(string message, int code = 400) =>
        new() { Success = false, Code = code, Message = message, Data = null };
}
