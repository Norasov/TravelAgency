using System.Diagnostics;

namespace TravelAgency.WebApi.Middleware;

/// <summary>
/// Пишет метод, путь, код ответа и время выполнения. Запрос дольше 1 секунды — Warning (2.4).
/// Строка запроса (query) не логируется: в ней могут быть телефон или email из поиска (9.2).
/// </summary>
public class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    private static readonly TimeSpan SlowThreshold = TimeSpan.FromSeconds(1);

    public async Task InvokeAsync(HttpContext context)
    {
        var stopwatch = Stopwatch.StartNew();
        try
        {
            await next(context);
        }
        finally
        {
            stopwatch.Stop();
            var level = stopwatch.Elapsed > SlowThreshold ? LogLevel.Warning : LogLevel.Information;
            logger.Log(level, "HTTP {Method} {Path} ответил {StatusCode} за {ElapsedMs} мс",
                context.Request.Method, context.Request.Path, context.Response.StatusCode, stopwatch.ElapsedMilliseconds);
        }
    }
}
