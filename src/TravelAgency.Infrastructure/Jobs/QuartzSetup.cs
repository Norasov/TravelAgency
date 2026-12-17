using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Quartz;
using TravelAgency.Application.Options;

namespace TravelAgency.Infrastructure.Jobs;

public static class QuartzSetup
{
    /// <summary>Quartz-задачи с cron из appsettings (Jobs:*) в часовом поясе агентства (UTC+5).</summary>
    public static IServiceCollection AddScheduledJobs(this IServiceCollection services, IConfiguration configuration)
    {
        var jobs = configuration.GetSection(JobsOptions.SectionName).Get<JobsOptions>() ?? new JobsOptions();
        var zoneId = configuration.GetSection(LocalizationOptions.SectionName).Get<LocalizationOptions>()?.TimeZone ?? "Asia/Dushanbe";
        var zone = TimeZoneInfo.FindSystemTimeZoneById(zoneId);

        services.AddQuartz(q =>
        {
            Schedule<BookingCompletionJob>(q, jobs.BookingCompletionCron, zone);
            Schedule<DepartureStatusJob>(q, jobs.DepartureStatusCron, zone);
            Schedule<DebtorReminderJob>(q, jobs.DebtorReminderCron, zone);
            Schedule<PartnerPayoutJob>(q, jobs.PartnerPayoutCron, zone);
        });
        services.AddQuartzHostedService(options => options.WaitForJobsToComplete = true);
        return services;
    }

    private static void Schedule<TJob>(IQuartzBuilder q, string cron, TimeZoneInfo zone) where TJob : IJob
    {
        var key = new JobKey(typeof(TJob).Name);
        q.AddJob<TJob>(options => options.WithIdentity(key));
        q.AddTrigger(trigger => trigger
            .ForJob(key)
            .WithIdentity($"{key.Name}-trigger")
            .WithCronSchedule(cron, schedule => schedule.InTimeZone(zone)));
    }
}
