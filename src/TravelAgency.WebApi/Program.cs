using TravelAgency.WebApi.BackgroundServices;
using System.Text.Json.Serialization;
using TravelAgency.Application;
using TravelAgency.Application.Abstractions;
using TravelAgency.WebApi.Services;
using TravelAgency.Infrastructure;
using TravelAgency.Infrastructure.Persistence.Seed;
using TravelAgency.WebApi.Extensions;
using TravelAgency.WebApi.Middleware;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddApplication(builder.Configuration);
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()))
    .AddGenericValidationResponse();
builder.Services.AddApiVersions();
builder.Services.AddFrontendCors(builder.Configuration);
builder.Services.AddApiSwagger();
builder.Services.AddApiLocalization(builder.Configuration);
builder.Services.AddHostedService<BookingExpirationService>();
builder.Services.AddHostedService<EmailSenderService>();

var app = builder.Build();

await DbInitializer.InitializeAsync(app.Services);

// Порядок важен (2.4): ошибки и логи → Swagger → маршрутизация → CORS → аутентификация → авторизация.
// Лог запроса снаружи обработчика ошибок: в лог попадает итоговый код ответа, в том числе 500.
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseGenericStatusCodeResponses();
// ФТ-14.1: после логирования и до маршрутизации — язык ответа по Accept-Language.
app.UseRequestLocalization();
app.UseSwagger();
app.UseSwaggerUI();
app.UseRouting();
app.UseCors(ApiVersioningCorsExtensions.FrontendPolicy);
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

/// <summary>Точка входа (нужна для интеграционных тестов).</summary>
public partial class Program;
