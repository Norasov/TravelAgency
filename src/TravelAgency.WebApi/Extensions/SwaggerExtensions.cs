using System.Reflection;
using Microsoft.OpenApi;

namespace TravelAgency.WebApi.Extensions;

public static class SwaggerExtensions
{
    private const string Bearer = "Bearer";

    /// <summary>Swagger с XML-комментариями и кнопкой Authorize (схема Bearer): токен из /auth/login.</summary>
    public static IServiceCollection AddApiSwagger(this IServiceCollection services)
    {
        services.AddEndpointsApiExplorer();
        services.AddSwaggerGen(options =>
        {
            options.SwaggerDoc("v1", new OpenApiInfo
            {
                Title = "TravelAgency API",
                Version = "v1",
                Description = "Турагентство: каталог туров, расчёт стоимости, бронирование, оплаты, отчёты. Суммы — в сомони (TJS)."
            });
            var xml = Path.Combine(AppContext.BaseDirectory, $"{Assembly.GetExecutingAssembly().GetName().Name}.xml");
            options.IncludeXmlComments(xml);
            options.SupportNonNullableReferenceTypes();

            options.AddSecurityDefinition(Bearer, new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT",
                In = ParameterLocation.Header,
                Description = "Вставьте токен из POST /api/v1/auth/login (без слова Bearer)"
            });
            options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
            {
                [new OpenApiSecuritySchemeReference(Bearer, document)] = []
            });
        });
        return services;
    }
}
