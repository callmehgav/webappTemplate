using System.Security.Claims;
using webappTemplate.Data;
using webappTemplate.Data.Models;
using webappTemplate.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.RateLimiting;

namespace webappTemplate.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public sealed class AdminController : ControllerBase
    {
        private readonly AppDbContext _database;

        private readonly IPasswordHasher<AdminUser>_passwordHasher;

        private readonly InsightsService _insightsService;

        private readonly ILogger<AdminController>_logger;

        public AdminController(
        AppDbContext database,
        IPasswordHasher<AdminUser> passwordHasher,
        InsightsService insightsService,
        ILogger<AdminController> logger)
        {
            _database = database;
            _passwordHasher = passwordHasher;
            _insightsService = insightsService;
            _logger = logger;
        }
        /// <summary>
        /// Verifies the administrator credentials and creates
        /// an encrypted HTTP-only authentication cookie.
        /// </summary>
        [HttpPost("login")]
        public async Task<IActionResult> Login(
            [FromBody] AdminLoginRequest request,
            CancellationToken cancellationToken)
        {
            // Count every submitted login attempt. Passwords and other
            // sensitive values are never written to the logs.
            await _insightsService.AddAsync(
                "login-attempts",
                1,
                cancellationToken);

            if (string.IsNullOrWhiteSpace(request.Username) ||
                string.IsNullOrWhiteSpace(request.Password))
            {
                _logger.LogWarning(
                    "Administrator login rejected because " +
                    "credentials were missing.");
                return await InvalidCredentialsAsync(
                    cancellationToken);
            }

            var normalizedUsername =
                request.Username
                    .Trim()
                    .ToUpperInvariant();

            var administrator =
                await _database.AdminUsers
                    .SingleOrDefaultAsync(
                        user =>
                            user.NormalizedUsername ==
                            normalizedUsername,
                        cancellationToken);

            if (administrator is null)
            {
                _logger.LogWarning(
                    "Administrator login failed from {RemoteAddress}.",
                    HttpContext.Connection
                        .RemoteIpAddress);
                return await InvalidCredentialsAsync(
                    cancellationToken);
            }

            var verificationResult =
                _passwordHasher.VerifyHashedPassword(
                    administrator,
                    administrator.PasswordHash,
                    request.Password);

            if (verificationResult ==
                PasswordVerificationResult.Failed)
            {
                _logger.LogWarning(
                    "Administrator login failed from {RemoteAddress}.",
                    HttpContext.Connection
                        .RemoteIpAddress);
                return await InvalidCredentialsAsync(
                    cancellationToken);
            }

            // Microsoft may recommend rehashing an older password hash
            // when the configured hashing strength changes.
            if (verificationResult ==PasswordVerificationResult.SuccessRehashNeeded)
            {
                administrator.PasswordHash =
                    _passwordHasher.HashPassword(
                        administrator,
                        request.Password);

                _logger.LogInformation(
                    "Administrator password hash was upgraded.");
            }

            var now = DateTimeOffset.UtcNow;

            administrator.LastLoginUtc = now;
            administrator.UpdatedUtc = now;

            await _database.SaveChangesAsync(
                cancellationToken);

            await AdminSession.SignInAsync(HttpContext, administrator);

            if (administrator.IsReadOnly)
            {
                await _insightsService.AddAsync(
                    "guest-logins",
                    1,
                    cancellationToken);
            }

            _logger.LogInformation(
                "Administrator {AdministratorId} logged in.",
                administrator.Id);

            return Ok(
                new
                {
                    success = true,
                    username = administrator.Username,
                    isReadOnly = administrator.IsReadOnly
                });
        }

        /// <summary>
        /// Reports whether the browser currently has a valid
        /// administrator authentication cookie.
        /// </summary>
        [Authorize]
        [HttpGet("session")]
        public IActionResult GetSession()
        {
            return Ok(
                new
                {
                    authenticated = true,
                    username = User.Identity?.Name,
                    isReadOnly = User.HasClaim(ReadOnlyAdminFilter.ClaimType, "true")
                });
        }
        /// <summary>
        /// Deletes the administrator authentication cookie.
        /// </summary>
        [Authorize]
        
        [HttpPost("logout")]
        public async Task<IActionResult> Logout()
        {
            var administratorId =
                User.FindFirstValue(ClaimTypes.NameIdentifier);

            await HttpContext.SignOutAsync(
                CookieAuthenticationDefaults.AuthenticationScheme);

            _logger.LogInformation(
                "Administrator {AdministratorId} logged out.",
                administratorId);

            return Ok(new { success = true });
        }

        [Authorize]
        [EnableRateLimiting("change-admin-password")]
        [HttpPost("password")]
        public async Task<IActionResult> ChangePassword(
            [FromBody] ChangeAdminPasswordRequest request,
            CancellationToken cancellationToken)
        {
            if (!Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id))
                return Unauthorized();

            var administrator = await _database.AdminUsers.AsNoTracking()
                .SingleOrDefaultAsync(user => user.Id == id, cancellationToken);
            if (administrator is null) return Unauthorized();
            if (administrator.IsReadOnly) return Forbid();

            if (string.IsNullOrWhiteSpace(request.CurrentPassword))
                return BadRequest(new { message = "Enter your current password." });
            if (string.IsNullOrWhiteSpace(request.NewPassword) || request.NewPassword.Length is < 8 or > 128)
                return BadRequest(new { message = "Use a new password between 8 and 128 characters." });
            if (request.NewPassword != request.ConfirmPassword)
                return BadRequest(new { message = "The new passwords do not match." });

            if (_passwordHasher.VerifyHashedPassword(administrator, administrator.PasswordHash,
                    request.CurrentPassword) == PasswordVerificationResult.Failed)
                return BadRequest(new { message = "Your current password is incorrect." });
            if (request.NewPassword == request.CurrentPassword)
                return BadRequest(new { message = "Choose a different password from your current one." });

            var previousHash = administrator.PasswordHash;
            administrator.PasswordHash = _passwordHasher.HashPassword(administrator, request.NewPassword);
            administrator.UpdatedUtc = DateTimeOffset.UtcNow;
            // Do not overwrite a concurrent change verified against an older password hash.
            var updated = await _database.AdminUsers
                .Where(user => user.Id == id && user.PasswordHash == previousHash && !user.IsReadOnly)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(user => user.PasswordHash, administrator.PasswordHash)
                    .SetProperty(user => user.UpdatedUtc, administrator.UpdatedUtc), cancellationToken);
            if (updated != 1)
                return Conflict(new { message = "Your account changed. Sign in again before retrying." });

            await AdminSession.SignInAsync(HttpContext, administrator);
            _logger.LogInformation("Administrator {AdministratorId} changed their password.", id);
            return Ok(new { success = true });
        }

        private async Task<IActionResult>InvalidCredentialsAsync(CancellationToken cancellationToken)
        {
            await _insightsService.AddAsync(
                "invalid-login-attempts",
                1,
                cancellationToken);

            return Unauthorized(
                new
                {
                    success = false,
                    message = "Invalid credentials."
                });
        }
    }
}
