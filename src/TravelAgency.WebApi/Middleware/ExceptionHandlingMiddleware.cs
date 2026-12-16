using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TravelAgency.Application.Common.Responses;

namespace TravelAgency.WebApi.Middleware;

/// <summary>
/// Ловит любое необработанное исключение, пишет его в лог уровнем Error и отдаёт
/// GenericResponse с кодом 500 без stack trace и внутренних деталей (2.4, 9.1).
/// </summary>
public class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // Клиент закрыл соединение — это не ошибка сервера.
            logger.LogInformation("Запрос {Method} {Path} отменён клиентом", context.Request.Method, context.Request.Path);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            // Гонка двух запросов на уникальное значение: проверка в сервисе прошла у обоих, база отказала второму.
            logger.LogWarning("Нарушение уникальности при сохранении: {Constraint}",
                ((PostgresException)ex.InnerException!).ConstraintName);
            await WriteAsync(context, GenericResponse.Fail("Запись с такими данными уже существует", StatusCodes.Status409Conflict));
        }
        catch (DbUpdateConcurrencyException ex)
        {
            logger.LogWarning(ex, "Конфликт параллельного изменения");
            await WriteAsync(context, GenericResponse.Fail("Запись уже изменена другим пользователем, повторите запрос", StatusCodes.Status409Conflict));
        }
        catch (NpgsqlException ex) when (ex.InnerException is System.Net.Sockets.SocketException || ex.IsTransient)
        {
            logger.LogCritical(ex, "Нет связи с базой данных");
            await WriteAsync(context, GenericResponse.Fail("Сервис временно недоступен", StatusCodes.Status503ServiceUnavailable));
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Необработанное исключение при запросе {Method} {Path}", context.Request.Method, context.Request.Path);
            await WriteAsync(context, GenericResponse.Fail("Внутренняя ошибка сервера. Подробности записаны в лог", StatusCodes.Status500InternalServerError));
        }
    }

    private static async Task WriteAsync(HttpContext context, GenericResponse response)
    {
        if (context.Response.HasStarted)
        {
            return;
        }
        context.Response.Clear();
        context.Response.StatusCode = response.Code;
        context.Response.ContentType = "application/json; charset=utf-8";
        await context.Response.WriteAsync(JsonSerializer.Serialize(response, JsonOptions));
    }
}
