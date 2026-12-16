using System.Text.Json;
using TravelAgency.Application.Common.Responses;

namespace TravelAgency.WebApi.Extensions;

public static class StatusCodeResponseExtensions
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    /// <summary>
    /// Пустые ответы 4xx (401 без токена, 403 без прав, 404 неизвестного адреса, 405…)
    /// превращаются в GenericResponse с понятным сообщением на русском (7.4).
    /// </summary>
    public static IApplicationBuilder UseGenericStatusCodeResponses(this IApplicationBuilder app) =>
        app.UseStatusCodePages(async context =>
        {
            var response = context.HttpContext.Response;
            var message = response.StatusCode switch
            {
                StatusCodes.Status401Unauthorized => "Требуется вход: нет токена, токен неверный или истёк",
                StatusCodes.Status403Forbidden => "Недостаточно прав для этого действия",
                StatusCodes.Status404NotFound => "Адрес не найден",
                StatusCodes.Status405MethodNotAllowed => "Метод не поддерживается",
                StatusCodes.Status415UnsupportedMediaType => "Неподдерживаемый формат данных, нужен application/json",
                _ => "Ошибка запроса"
            };
            response.ContentType = "application/json; charset=utf-8";
            await response.WriteAsync(JsonSerializer.Serialize(GenericResponse.Fail(message, response.StatusCode), JsonOptions));
        });
}
