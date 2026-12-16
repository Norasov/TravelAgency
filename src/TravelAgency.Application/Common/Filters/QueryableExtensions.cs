using System.Linq.Expressions;

namespace TravelAgency.Application.Common.Filters;

public static class QueryableExtensions
{
    /// <summary>Добавляет Where, только если условие выполнено (фильтр заполнен).</summary>
    public static IQueryable<T> WhereIf<T>(this IQueryable<T> query, bool condition, Expression<Func<T, bool>> predicate) =>
        condition ? query.Where(predicate) : query;

    public static IOrderedQueryable<T> OrderByDir<T, TKey>(this IQueryable<T> query, Expression<Func<T, TKey>> key, bool desc) =>
        desc ? query.OrderByDescending(key) : query.OrderBy(key);

    /// <summary>Skip/Take по фильтру. Вызывается строго после OrderBy (9.5).</summary>
    public static IQueryable<T> Page<T>(this IOrderedQueryable<T> query, PagedFilter filter) =>
        query.Skip(filter.Skip).Take(filter.Size);
}
