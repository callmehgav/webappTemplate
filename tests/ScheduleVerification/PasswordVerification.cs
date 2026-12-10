using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using webappTemplate.Controllers;
using webappTemplate.Data;
using webappTemplate.Data.Models;
using webappTemplate.Services;

static class PasswordVerification
{
    public static async Task Run(AppDbContext database)
    {
        var hasher = new PasswordHasher<AdminUser>();
        const string oldPassword = "original password for tests";
        const string newPassword = "NewPass8";
        var owner = new AdminUser { Username = "password-owner", NormalizedUsername = "PASSWORD-OWNER", PasswordHash = "" };
        owner.PasswordHash = hasher.HashPassword(owner, oldPassword);
        database.AdminUsers.Add(owner);
        await database.SaveChangesAsync();
        var originalHash = owner.PasswordHash;
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(database);
        services.AddSingleton<IDataProtectionProvider>(new EphemeralDataProtectionProvider());
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(options => options.Events.OnValidatePrincipal = AdminSession.ValidateAsync);
        await using var provider = services.BuildServiceProvider();
        var scopes = new List<IServiceScope>();

        DefaultHttpContext Http(string? cookie = null)
        {
            var scope = provider.CreateScope();
            scopes.Add(scope);
            var http = new DefaultHttpContext { RequestServices = scope.ServiceProvider };
            http.Response.Body = new MemoryStream();
            if (cookie is not null) http.Request.Headers.Cookie = cookie;
            return http;
        }
        AdminController Controller(DefaultHttpContext http) => new(database, hasher,
            new InsightsService(database), NullLogger<AdminController>.Instance)
            { ControllerContext = new ControllerContext { HttpContext = http } };
        static string Cookie(DefaultHttpContext http) => http.Response.Headers.SetCookie.ToString().Split(';')[0];
        ChangeAdminPasswordRequest Request(string current = oldPassword, string next = newPassword, string? confirm = null) =>
            new() { CurrentPassword = current, NewPassword = next, ConfirmPassword = confirm ?? next };

        var loginHttp = Http();
        Check(await Controller(loginHttp).Login(new() { Username = owner.Username, Password = oldPassword }, default) is OkObjectResult,
            "Password test account can log in");
        var oldCookie = Cookie(loginHttp);
        var otherSession = Http(oldCookie);
        var auth = await otherSession.AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        Check(auth.Succeeded, "Versioned login cookie authenticates before a password change");
        otherSession.User = auth.Principal!;
        var controller = Controller(otherSession);

        Check(await controller.ChangePassword(Request(current: "wrong password"), default) is BadRequestObjectResult,
            "Incorrect current password is rejected");
        Check(await controller.ChangePassword(Request(confirm: "different confirmation"), default) is BadRequestObjectResult,
            "Mismatched confirmation is rejected");
        foreach (var value in new[] { "1234567", new string('x', 129), new string(' ', 8) })
            Check(await controller.ChangePassword(Request(next: value), default) is BadRequestObjectResult,
                "Invalid password length or whitespace is rejected");
        Check(await controller.ChangePassword(Request(next: oldPassword), default) is BadRequestObjectResult,
            "Reusing the current password is rejected");
        Check((await database.AdminUsers.AsNoTracking().SingleAsync(user => user.Id == owner.Id)).PasswordHash == originalHash,
            "Rejected changes leave the stored password untouched");

        Check(await Controller(Http()).ChangePassword(Request(), default) is UnauthorizedResult,
            "An unidentified request cannot change an account password");
        var guest = await database.AdminUsers.AsNoTracking().SingleAsync(user => user.NormalizedUsername == "GUEST");
        var guestHttp = Http();
        guestHttp.User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, guest.Id.ToString()) }, "Cookies"));
        Check(await Controller(guestHttp).ChangePassword(Request(), default) is ForbidResult,
            "Guest password changes are rejected even without the MVC guest filter");

        Check(await controller.ChangePassword(Request(), default) is OkObjectResult, "Valid password change succeeds");
        var changed = await database.AdminUsers.AsNoTracking().SingleAsync(user => user.Id == owner.Id);
        Check(changed.PasswordHash != newPassword && hasher.VerifyHashedPassword(changed, changed.PasswordHash, newPassword) != PasswordVerificationResult.Failed,
            "The new password is stored as a verifiable hash");
        Check(hasher.VerifyHashedPassword(changed, changed.PasswordHash, oldPassword) == PasswordVerificationResult.Failed,
            "The old password no longer verifies");
        Check(!(await Http(oldCookie).AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme)).Succeeded,
            "Old browser sessions are revoked after a password change");
        Check((await Http(Cookie(otherSession)).AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme)).Succeeded,
            "The browser that changed the password receives a valid replacement session");

        // Login uses a fresh request scope in production; clear this harness's shared tracker.
        database.ChangeTracker.Clear();
        Check(await Controller(Http()).Login(new() { Username = owner.Username, Password = oldPassword }, default) is UnauthorizedObjectResult,
            "Login rejects the previous password");
        Check(await Controller(Http()).Login(new() { Username = owner.Username, Password = newPassword }, default) is OkObjectResult,
            "Login accepts the new password");
        foreach (var scope in scopes) scope.Dispose();
    }

    private static void Check(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
        Console.WriteLine($"PASS: {message}");
    }
}
