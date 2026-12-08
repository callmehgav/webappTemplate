using System.Reflection;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Controllers;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using webappTemplate.Controllers;
using webappTemplate.Data;
using webappTemplate.Data.Models;
using webappTemplate.Services;

static class GuestVerification
{
    public static async Task Run(AppDbContext database)
    {
        var hasher = new PasswordHasher<AdminUser>();
        var owner = new AdminUser { Username = "verification-owner", NormalizedUsername = "VERIFICATION-OWNER", PasswordHash = "" };
        owner.PasswordHash = hasher.HashPassword(owner, "owner-test-password");
        database.AdminUsers.Add(owner);
        await database.SaveChangesAsync();
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton(database);
        services.AddSingleton<IPasswordHasher<AdminUser>>(hasher);
        services.AddSingleton<IDataProtectionProvider>(new EphemeralDataProtectionProvider());
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie();
        await using var provider = services.BuildServiceProvider();
        await DatabaseSeeder.SeedAsync(provider);
        await DatabaseSeeder.SeedAsync(provider);
        var guest = await database.AdminUsers.SingleAsync(user => user.NormalizedUsername == "GUEST");
        Check(guest.IsReadOnly && hasher.VerifyHashedPassword(guest, guest.PasswordHash, "justlooking") != PasswordVerificationResult.Failed,
            "Guest is seeded once with the requested hashed password and view-only permission");
        Check(!owner.IsReadOnly, "Existing administrators retain full access");

        using var loginScope = provider.CreateScope();
        var http = new DefaultHttpContext { RequestServices = loginScope.ServiceProvider };
        http.Response.Body = new MemoryStream();
        var controller = new AdminController(database, hasher, new InsightsService(database), NullLogger<AdminController>.Instance)
        { ControllerContext = new ControllerContext { HttpContext = http } };
        var insightsController = new InsightsController(new InsightsService(database));
        Check(Body(await insightsController.GetSummary(default)).GetProperty("guest-logins").GetInt64() == 0,
            "Insights reports zero guest logins before the first successful sign-in");
        var login = await controller.Login(new AdminLoginRequest { Username = "guest", Password = "justlooking" }, default);
        Check(login is OkObjectResult && Body(login).GetProperty("isReadOnly").GetBoolean(), "Guest can log in as view-only");
        Check(Body(await insightsController.GetSummary(default)).GetProperty("guest-logins").GetInt64() == 1,
            "A successful guest login increments the guest insight");
        var cookie = http.Response.Headers.SetCookie.ToString().Split(';')[0];
        Check(!string.IsNullOrEmpty(cookie), "Guest login issues an authentication cookie");
        using var sessionScope = provider.CreateScope();
        var session = new DefaultHttpContext { RequestServices = sessionScope.ServiceProvider };
        session.Request.Headers.Cookie = cookie;
        var authentication = await session.AuthenticateAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        Check(authentication.Succeeded && authentication.Principal!.HasClaim(ReadOnlyAdminFilter.ClaimType, "true"),
            "Guest permission survives authentication from the encrypted cookie");
        session.User = authentication.Principal!;
        controller.ControllerContext = new ControllerContext { HttpContext = session };
        Check(Body(controller.GetSession()).GetProperty("isReadOnly").GetBoolean(), "Session restoration reports view-only access");
        Check(await controller.Login(new AdminLoginRequest { Username = "guest", Password = "wrong" }, default) is UnauthorizedObjectResult,
            "An incorrect guest password is rejected");
        Check(Body(await insightsController.GetSummary(default)).GetProperty("guest-logins").GetInt64() == 1,
            "Rejected guest logins do not increment the guest insight");
        var ownerHttp = new DefaultHttpContext { RequestServices = loginScope.ServiceProvider };
        ownerHttp.Response.Body = new MemoryStream();
        controller.ControllerContext = new ControllerContext { HttpContext = ownerHttp };
        Check(await controller.Login(new AdminLoginRequest { Username = owner.Username, Password = "owner-test-password" }, default) is OkObjectResult,
            "An administrator can still log in");
        Check(Body(await insightsController.GetSummary(default)).GetProperty("guest-logins").GetInt64() == 1,
            "Administrator logins do not increment the guest insight");

        var filter = new ReadOnlyAdminFilter();
        var actions = typeof(AdminController).Assembly.GetTypes().Where(type => typeof(ControllerBase).IsAssignableFrom(type))
            .SelectMany(type => type.GetMethods().Where(method => method.DeclaringType == type)
                .SelectMany(method => method.GetCustomAttributes<HttpMethodAttribute>()
                    .SelectMany(attribute => attribute.HttpMethods.Select(verb => (type, method, verb)))))
            .Where(action => action.type.IsDefined(typeof(AuthorizeAttribute), true) || action.method.IsDefined(typeof(AuthorizeAttribute), true))
            .ToList();
        foreach (var (type, method, verb) in actions)
        {
            var context = Context(type, method, verb, session.User);
            filter.OnAuthorization(context);
            var safe = verb is "GET" or "HEAD" or "OPTIONS" || type == typeof(AdminController) && method.Name == nameof(AdminController.Logout);
            if (safe ? context.Result is not null : context.Result is not ObjectResult { StatusCode: 403 })
                throw new Exception($"Incorrect guest permission for {verb} {type.Name}.{method.Name}");
            var ownerContext = Context(type, method, verb, new ClaimsPrincipal(new ClaimsIdentity([new Claim(ReadOnlyAdminFilter.ClaimType, "false")], "Cookies")));
            filter.OnAuthorization(ownerContext);
            if (ownerContext.Result is not null) throw new Exception("Owner access was blocked.");
        }
        Check(actions.Count > 30, $"Guest reads and logout are allowed; all protected writes are blocked across {actions.Count} actions; owner access is unchanged");
    }

    static AuthorizationFilterContext Context(Type type, MethodInfo method, string verb, ClaimsPrincipal user)
    {
        var http = new DefaultHttpContext { User = user };
        http.Request.Method = verb;
        return new AuthorizationFilterContext(new ActionContext(http, new RouteData(), new ControllerActionDescriptor
        { ControllerTypeInfo = type.GetTypeInfo(), MethodInfo = method }), new List<IFilterMetadata>());
    }
    static JsonElement Body(IActionResult result) => JsonSerializer.SerializeToElement(((OkObjectResult)result).Value);
    static void Check(bool condition, string message)
    {
        if (!condition) throw new Exception(message);
        Console.WriteLine($"PASS: {message}");
    }
}
