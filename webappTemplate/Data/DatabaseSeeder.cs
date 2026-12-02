using webappTemplate.Data.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;

namespace webappTemplate.Data
{
    public static class DatabaseSeeder
    {
        public static async Task SeedAsync(
            IServiceProvider services)
        {
            var database =
                services.GetRequiredService<AppDbContext>();

            var passwordHasher =
                services.GetRequiredService<
                    IPasswordHasher<AdminUser>>();

            var logger =
                services.GetRequiredService<ILoggerFactory>()
                    .CreateLogger("DatabaseSeeder");

            await SeedAdministratorAsync(
                database,
                passwordHasher,
                logger);

            await SeedSiteContentAsync(database);
            await SeedGuestAsync(database, passwordHasher);
            await SeedScheduleAsync(database);

            logger.LogInformation(
                "Database seeding completed successfully.");
        }

        private static async Task SeedAdministratorAsync(
            AppDbContext database,
            IPasswordHasher<AdminUser> passwordHasher,
            ILogger logger)
        {
            // Visual Studio loads these from launchSettings.json.
            // Railway loads them from the service variables.
            var username =
                Environment.GetEnvironmentVariable(
                    "ADMIN_USERNAME");

            var password =
                Environment.GetEnvironmentVariable(
                    "ADMIN_PASSWORD");

            if (string.IsNullOrWhiteSpace(username) ||
                string.IsNullOrWhiteSpace(password))
            {
                logger.LogWarning(
                    "Administrator credentials are missing. " +
                    "Configure ADMIN_USERNAME and ADMIN_PASSWORD.");

                return;
            }

            var normalizedUsername =
                NormalizeUsername(username);

            // Preserve existing passwords unless recovery is explicitly requested.
            var existingAdministrator =
                await database.AdminUsers.SingleOrDefaultAsync(
                    existing =>
                        existing.NormalizedUsername ==
                        normalizedUsername);

            if (existingAdministrator is not null)
            {
                var resetRequested = bool.TryParse(
                    Environment.GetEnvironmentVariable("ADMIN_RESET_PASSWORD"),
                    out var resetPassword) && resetPassword;
                if (resetRequested)
                {
                    var verification = passwordHasher.VerifyHashedPassword(
                        existingAdministrator, existingAdministrator.PasswordHash, password);
                    if (verification != PasswordVerificationResult.Success)
                    {
                        existingAdministrator.PasswordHash = passwordHasher.HashPassword(existingAdministrator, password);
                        existingAdministrator.UpdatedUtc = DateTimeOffset.UtcNow;
                        await database.SaveChangesAsync();
                        logger.LogWarning("Administrator password reset from configured environment credentials. Remove ADMIN_RESET_PASSWORD after recovery.");
                    }
                    else
                    {
                        logger.LogInformation("Administrator password already matches the configured environment credentials. Remove ADMIN_RESET_PASSWORD after recovery.");
                    }
                }
                return;
            }

            var administrator = new AdminUser
            {
                Id = Guid.NewGuid(),
                Username = username.Trim(),
                NormalizedUsername = normalizedUsername,

                // Set immediately below using Microsoft's password hasher.
                PasswordHash = string.Empty,

                CreatedUtc = DateTimeOffset.UtcNow,
                UpdatedUtc = DateTimeOffset.UtcNow
            };

            administrator.PasswordHash =
                passwordHasher.HashPassword(
                    administrator,
                    password);

            database.AdminUsers.Add(administrator);
            await database.SaveChangesAsync();

            logger.LogInformation(
                "Created the administrator account.");
        }

        private static async Task SeedGuestAsync(AppDbContext database, IPasswordHasher<AdminUser> passwordHasher)
        {
            var guest = await database.AdminUsers.SingleOrDefaultAsync(user => user.NormalizedUsername == "GUEST");
            if (guest is null)
            {
                guest = new AdminUser { Username = "guest", NormalizedUsername = "GUEST", PasswordHash = string.Empty, IsReadOnly = true };
                database.AdminUsers.Add(guest);
            }
            guest.IsReadOnly = true;
            if (string.IsNullOrEmpty(guest.PasswordHash) ||
                passwordHasher.VerifyHashedPassword(guest, guest.PasswordHash, "justlooking") != PasswordVerificationResult.Success)
            {
                guest.PasswordHash = passwordHasher.HashPassword(guest, "justlooking");
                guest.UpdatedUtc = DateTimeOffset.UtcNow;
            }
            await database.SaveChangesAsync();
        }

        private static async Task SeedSiteContentAsync(
            AppDbContext database)
        {
            const string contentKey = "about.body";

            var exists =
                await database.SiteContent.AnyAsync(
                    existing =>
                        existing.ContentKey ==
                        contentKey);

            if (exists)
            {
                return;
            }

            database.SiteContent.Add(
                new SiteContent
                {
                    ContentKey = contentKey,
                    Title = "About this Website",
                    Format = SiteContentFormat.Markdown,
                    Content =
                        """This is the foundation for a reusable website template."""
                });

            await database.SaveChangesAsync();
        }

        private static string NormalizeUsername(
            string username)
        {
            return username.Trim().ToUpperInvariant();
        }

        private static async Task SeedScheduleAsync(AppDbContext database)
        {
            if (!await database.ScheduleSettings.AnyAsync())
            {
                database.ScheduleSettings.Add(new ScheduleSettings
                {
                    Id = 1,
                    BusinessHoursJson = JsonSerializer.Serialize(
                        Enumerable.Range(0, 7).Select(day => new
                        {
                            dayOfWeek = day,
                            start = "09:00",
                            end = day == 0 ? "16:00" : "17:00",
                            isClosed = day == 0
                        })),
                    LabelsJson = JsonSerializer.Serialize(new[]
                    {
                        new { name = "Main calendar", color = "#8b5cf6" }
                    }),
                    ServicesJson = JsonSerializer.Serialize(new[]
                    {
                        "Standard appointment",
                        "Extended appointment",
                        "Consultation"
                    })
                });
            }

            await database.SaveChangesAsync();
        }
    }
}
