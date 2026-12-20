using TravelAgency.WebApi.BackgroundServices;
using Microsoft.Extensions.FileProviders;
using TravelAgency.Infrastructure.Files;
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
// Б-1: загруженные фото. Имена — новые Guid, внутри только WebP, созданный сервером; раньше SPA и её заголовков.
var photoFolder = app.Services.GetRequiredService<PhotoStorage>().Folder;
Directory.CreateDirectory(photoFolder);
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(photoFolder),
    RequestPath = UploadOptions.RequestPath,
    OnPrepareResponse = c =>
    {
        c.Context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        c.Context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    }
});
// В Railway собранный фронтенд лежит в wwwroot и работает на том же адресе, что API.
if (app.Environment.WebRootFileProvider.GetFileInfo("index.html").Exists)
{
    app.Use(async (context, next) =>
    {
        if (!context.Request.Path.StartsWithSegments("/api") &&
            !context.Request.Path.StartsWithSegments("/share") &&
            !context.Request.Path.StartsWithSegments(UploadOptions.RequestPath) &&
            !context.Request.Path.StartsWithSegments("/swagger"))
        {
            context.Response.OnStarting(() =>
            {
                context.Response.Headers["Cache-Control"] = context.Request.Path.StartsWithSegments("/assets")
                    ? "public, max-age=31536000, immutable"
                    : "no-cache";
                context.Response.Headers["Content-Security-Policy"] =
                    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'";
                context.Response.Headers["X-Content-Type-Options"] = "nosniff";
                return Task.CompletedTask;
            });
        }

        await next();
    });
    app.UseDefaultFiles();
    app.UseStaticFiles();
}
app.UseSwagger();
app.UseSwaggerUI();
app.UseRouting();
app.UseCors(ApiVersioningCorsExtensions.FrontendPolicy);
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
if (app.Environment.WebRootFileProvider.GetFileInfo("index.html").Exists)
{
    // Вложенные маршруты SPA должны открываться и после обновления страницы.
    app.MapFallbackToFile("index.html");
}

app.Run();

/// <summary>Точка входа (нужна для интеграционных тестов).</summary>
public partial class Program;
