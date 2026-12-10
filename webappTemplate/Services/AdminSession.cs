using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using webappTemplate.Data;
using webappTemplate.Data.Models;

namespace webappTemplate.Services;

public static class AdminSession
{
    private const string PasswordVersionClaim = "admin_password_version";

    private static string PasswordVersion(string hash) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(hash)));

    public static Task SignInAsync(HttpContext context, AdminUser administrator) =>
        context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(new ClaimsIdentity(new[]
            {
                new Claim(ClaimTypes.NameIdentifier, administrator.Id.ToString()),
                new Claim(ClaimTypes.Name, administrator.Username),
                new Claim(ReadOnlyAdminFilter.ClaimType, administrator.IsReadOnly ? "true" : "false"),
                new Claim(PasswordVersionClaim, PasswordVersion(administrator.PasswordHash))
            }, CookieAuthenticationDefaults.AuthenticationScheme)),
            new AuthenticationProperties { IsPersistent = false, AllowRefresh = false });

    // Password changes and recovery revoke old cookies on their next request.
    public static async Task ValidateAsync(CookieValidatePrincipalContext context)
    {
        var database = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
        var idValue = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
        var administrator = Guid.TryParse(idValue, out var id)
            ? await database.AdminUsers.AsNoTracking().SingleOrDefaultAsync(user => user.Id == id,
                context.HttpContext.RequestAborted)
            : null;

        if (administrator is not null &&
            context.Principal?.FindFirstValue(PasswordVersionClaim) == PasswordVersion(administrator.PasswordHash) &&
            context.Principal.HasClaim(ReadOnlyAdminFilter.ClaimType, administrator.IsReadOnly ? "true" : "false"))
            return;

        context.RejectPrincipal();
        await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    }
}
