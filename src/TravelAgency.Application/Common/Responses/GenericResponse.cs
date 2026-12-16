using System.Text.Json.Serialization;

namespace TravelAgency.Application.Common.Responses;

/// <summary>
/// Единый конверт ответа API (7.1). Сервис создаёт его через <see cref="Ok"/> или <see cref="Fail"/>,
/// контроллер только передаёт: <c>return StatusCode(result.Code, result);</c>
/// </summary>
public class GenericResponse<T>
{
    [JsonPropertyOrder(-5)] public bool Success { get; init; }
    [JsonPropertyOrder(-4)] public int Code { get; init; }
    [JsonPropertyOrder(-3)] public string Message { get; init; } = string.Empty;
    [JsonPropertyOrder(-2)] public T? Data { get; init; }
    [JsonPropertyOrder(10)] public List<string> Errors { get; init; } = [];

    public static GenericResponse<T> Ok(T data, string message = "Успешно", int code = 200) =>
        new() { Success = true, Code = code, Message = message, Data = data };

    public static GenericResponse<T> Created(T data, string message = "Создано") => Ok(data, message, 201);

    public static GenericResponse<T> Fail(string message, int code = 400, IEnumerable<string>? errors = null) =>
        new() { Success = false, Code = code, Message = message, Errors = errors?.ToList() ?? [] };

    public static GenericResponse<T> NotFound(string message = "Запись не найдена") => Fail(message, 404);

    public static GenericResponse<T> Conflict(string message) => Fail(message, 409);

    public static GenericResponse<T> Forbidden(string message = "Недостаточно прав") => Fail(message, 403);
}

/// <summary>Ответ без данных (удаление, смена статуса).</summary>
public class GenericResponse : GenericResponse<object?>
{
    public static GenericResponse Done(string message = "Успешно") =>
        new() { Success = true, Code = 200, Message = message };

    public static new GenericResponse Fail(string message, int code = 400, IEnumerable<string>? errors = null) =>
        new() { Success = false, Code = code, Message = message, Errors = errors?.ToList() ?? [] };
}
