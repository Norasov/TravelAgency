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
builder.Services.AddApiSwagger();

var app = builder.Build();

await DbInitializer.InitializeAsync(app.Services);

// Порядок важен (2.4): ошибки и логи → Swagger → маршрутизация → CORS → аутентификация → авторизация.
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseGenericStatusCodeResponses();
app.UseSwagger();
app.UseSwaggerUI();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();

/// <summary>Точка входа (нужна для интеграционных тестов).</summary>
public partial class Program;
