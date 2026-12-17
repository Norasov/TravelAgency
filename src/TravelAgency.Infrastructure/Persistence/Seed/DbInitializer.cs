using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using TravelAgency.Application.Abstractions;
using TravelAgency.Application.Identity;
using TravelAgency.Application.Options;
using TravelAgency.Infrastructure.Options;

namespace TravelAgency.Infrastructure.Persistence.Seed;

/// <summary>
/// Запускается при старте приложения: применяет миграции, создаёт роли, первого администратора,
/// демо-пользователей и демо-данные (9.4, 12.9). Повторный запуск ничего не дублирует.
/// </summary>
public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var provider = scope.ServiceProvider;
        var logger = provider.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(DbInitializer));
        var db = provider.GetRequiredService<AppDbContext>();

        try
        {
            await db.Database.MigrateAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogCritical(ex, "Нет связи с базой данных: миграции не применены");
            throw;
        }
        logger.LogInformation("Миграции применены");

        var options = provider.GetRequiredService<IOptions<SeedOptions>>().Value;
        var roleManager = provider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager = provider.GetRequiredService<UserManager<AppUser>>();
        var clock = provider.GetRequiredService<IDateTimeProvider>();

        foreach (var role in Roles.All)
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>(role));
                logger.LogInformation("Создана роль {Role}", role);
            }
        }

        if (string.IsNullOrWhiteSpace(options.AdminPassword))
        {
            logger.LogWarning("Seed:AdminPassword не задан — первый администратор не создан. Задайте ADMIN_PASSWORD в .env");
        }
        else
        {
            await EnsureUserAsync(userManager, logger, clock, options.AdminEmail, "Администратор агентства",
                options.AdminPassword, Roles.Admin);
        }

        if (!options.DemoData)
        {
            return;
        }

        if (string.IsNullOrWhiteSpace(options.DemoPassword))
        {
            logger.LogWarning("Seed:DemoPassword не задан — демо-пользователи не созданы");
            return;
        }

        var manager = await EnsureUserAsync(userManager, logger, clock, DemoUsers.ManagerEmail, "Менеджер Каримова Нигина",
            options.DemoPassword, Roles.Manager);
        var client = await EnsureUserAsync(userManager, logger, clock, DemoUsers.ClientEmail, "Рахимов Фаррух",
            options.DemoPassword, Roles.Client);

        var bookings = new DemoBookingSeeder(db, clock,
            provider.GetRequiredService<IOptions<PricingOptions>>().Value,
            provider.GetRequiredService<IOptions<PenaltyOptions>>().Value,
            provider.GetRequiredService<IOptions<BookingOptions>>().Value,
            logger);
        var seeder = new DemoDataSeeder(db, clock, logger);
        await seeder.SeedAsync(manager.Id, client.Id, bookings, cancellationToken);

        // 12.9: партнёры и туры выходного дня.
        var partnerUsers = new Dictionary<string, Guid>();
        foreach (var p in DomesticDemoSeeder.Partners)
        {
            var user = await EnsureUserAsync(userManager, logger, clock, p.Email, p.FullName, options.DemoPassword, Roles.Partner);
            if (p.Status == Domain.Enums.PartnerStatus.Blocked)
            {
                user.IsActive = false;
                await userManager.UpdateAsync(user);
            }
            partnerUsers[p.Email] = user.Id;
        }
        var home = provider.GetRequiredService<IOptions<LocalizationOptions>>().Value.HomeCountry;
        await new DomesticDemoSeeder(db, clock, logger).SeedAsync(home, partnerUsers, cancellationToken);
        await new GuesthouseDemoSeeder(db, clock, provider.GetRequiredService<IOptions<PenaltyOptions>>().Value, logger)
            .SeedAsync(cancellationToken);

        // 12.9: выплаты партнёрам за прошлый месяц тем же расчётом, что PartnerPayoutJob; одна из них уже Paid.
        if (!await db.PartnerPayouts.AnyAsync(cancellationToken))
        {
            await provider.GetRequiredService<Application.Abstractions.Services.IPayoutService>().CreateForPreviousMonthAsync(cancellationToken);
            var first = await db.PartnerPayouts.OrderByDescending(p => p.PayoutAmount).FirstOrDefaultAsync(cancellationToken);
            if (first is not null)
            {
                first.Status = Domain.Enums.PayoutStatus.Paid;
                first.PaidAt = clock.UtcNow.AddDays(-2);
                first.UserId = await db.Users.Where(u => u.Email == options.AdminEmail).Select(u => (Guid?)u.Id).FirstOrDefaultAsync(cancellationToken);
                await db.SaveChangesAsync(cancellationToken);
            }
            logger.LogInformation("Демо-данные 12.9: выплат партнёрам {Count}", await db.PartnerPayouts.CountAsync(cancellationToken));
        }
    }

    private static async Task<AppUser> EnsureUserAsync(UserManager<AppUser> userManager, ILogger logger,
        IDateTimeProvider clock, string email, string fullName, string password, string role)
    {
        var user = await userManager.FindByEmailAsync(email);
        if (user is not null)
        {
            return user;
        }

        user = new AppUser
        {
            Id = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            FullName = fullName,
            IsActive = true,
            CreatedAt = clock.UtcNow
        };
        var result = await userManager.CreateAsync(user, password);
        if (!result.Succeeded)
        {
            throw new InvalidOperationException(
                $"Не удалось создать пользователя с ролью {role}: {string.Join("; ", result.Errors.Select(e => e.Description))}");
        }
        await userManager.AddToRoleAsync(user, role);
        logger.LogInformation("Создан пользователь {UserId} с ролью {Role}", user.Id, role);
        return user;
    }
}

/// <summary>Логины демо-пользователей (пароль — Seed:DemoPassword).</summary>
public static class DemoUsers
{
    public const string ManagerEmail = "manager@travelagency.tj";
    public const string ClientEmail = "client@travelagency.tj";
    public const string PartnerEmail = "partner@travelagency.tj";
}
