using Microsoft.AspNetCore.Mvc;
using TravelAgency.Application.Common.Responses;

namespace TravelAgency.WebApi.Extensions;

public static class ApiBehaviorExtensions
{
    /// <summary>Ошибки валидации DTO ([Required], [Range]…) — 400 в формате GenericResponse со списком errors.</summary>
    public static IMvcBuilder AddGenericValidationResponse(this IMvcBuilder builder)
    {
        builder.ConfigureApiBehaviorOptions(options =>
        {
            options.InvalidModelStateResponseFactory = context =>
            {
                var errors = context.ModelState
                    .Where(e => e.Value is { Errors.Count: > 0 })
                    .SelectMany(e => e.Value!.Errors.Select(err =>
                        string.IsNullOrWhiteSpace(err.ErrorMessage)
                            ? $"{e.Key}: неверное значение"
                            : err.ErrorMessage.StartsWith("The ") || err.ErrorMessage.Contains("JSON")
                                ? $"{e.Key}: неверное значение"
                                : err.ErrorMessage))
                    .Distinct()
                    .ToList();

                var logger = context.HttpContext.RequestServices.GetRequiredService<ILoggerFactory>()
                    .CreateLogger("Validation");
                logger.LogWarning("Ошибка валидации запроса {Path}: {ErrorsCount} ошибок",
                    context.HttpContext.Request.Path, errors.Count);

                return new BadRequestObjectResult(GenericResponse.Fail("Ошибка валидации", 400, errors));
            };
        });
        return builder;
    }
}
