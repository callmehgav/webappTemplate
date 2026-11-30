using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using webappTemplate.Data;
using webappTemplate.Data.Models;
using webappTemplate.Services;

namespace webappTemplate.Controllers
{
    [ApiController]
    [Route("api/branding")]
    public sealed partial class BrandingController : ControllerBase
    {
        private const long MaximumImageBytes = 10 * 1024 * 1024;
        private const long MaximumRequestBytes = 11 * 1024 * 1024;
        private readonly AppDbContext _database;

        public BrandingController(AppDbContext database)
        {
            _database = database;
        }

        [HttpGet]
        public async Task<IActionResult> GetSettings(CancellationToken cancellationToken)
        {
            var settings = await GetOrCreateSettingsAsync(cancellationToken);
            return Ok(await CreateResponseAsync(settings, cancellationToken));
        }

        [Authorize]
        [HttpPut("admin/logo-tint")]
        public async Task<IActionResult> UpdateLogoTint([FromBody] LogoTintRequest request, CancellationToken cancellationToken)
        {
            var color = request.Color?.Trim() ?? string.Empty;
            if (!HexColorPattern().IsMatch(color))
                return BadRequest(new { message = "Choose a valid six-digit logo color." });
            var settings = await GetOrCreateSettingsAsync(cancellationToken);
            settings.LogoTintEnabled = request.Enabled;
            settings.LogoTintColor = color.ToLowerInvariant();
            settings.UpdatedUtc = DateTimeOffset.UtcNow;
            await _database.SaveChangesAsync(cancellationToken);
            return Ok(await CreateResponseAsync(settings, cancellationToken));
        }

        [Authorize]
        [HttpPut("admin/settings")]
        public async Task<IActionResult> UpdateSettings(
            [FromBody] BrandingSettingsRequest request,
            CancellationToken cancellationToken)
        {
            var color = request.BackgroundColor?.Trim() ?? string.Empty;
            if (!HexColorPattern().IsMatch(color))
            {
                return BadRequest(new { message = "Choose a valid six-digit background color." });
            }

            var headingColors = new[] { request.H1Color, request.H2Color, request.H3Color, request.PColor, request.ButtonColor, request.ButtonTextColor };
            if (headingColors.Any(value => !HexColorPattern().IsMatch(value?.Trim() ?? string.Empty)))
                return BadRequest(new { message = "Choose valid six-digit heading colors." });

            var allowedFonts = new HashSet<string>(FontCatalog.BuiltIn, StringComparer.OrdinalIgnoreCase);
            var customFontIds = await _database.CustomFonts.AsNoTracking().Select(font => font.Id).ToListAsync(cancellationToken);
            allowedFonts.UnionWith(customFontIds.Select(FontFamily));
            if (!allowedFonts.Contains(request.H1FontFamily ?? string.Empty) ||
                !allowedFonts.Contains(request.H2FontFamily ?? string.Empty) ||
                !allowedFonts.Contains(request.H3FontFamily ?? string.Empty) ||
                !allowedFonts.Contains(request.PFontFamily ?? string.Empty))
                return BadRequest(new { message = "Choose a built-in font or an uploaded custom font." });

            var settings = await GetOrCreateSettingsAsync(cancellationToken);
            if (request.UseBackgroundImage &&
                (!settings.BackgroundMediaItemId.HasValue ||
                 !await _database.MediaItems.AnyAsync(
                     item => item.Id == settings.BackgroundMediaItemId.Value &&
                             item.Usage == MediaUsage.PageBackground,
                     cancellationToken)))
            {
                return BadRequest(new { message = "Upload a background image before selecting image mode." });
            }

            settings.BackgroundColor = color.ToLowerInvariant();
            settings.UseBackgroundImage = request.UseBackgroundImage;
            settings.UseAmbientBackground = !request.UseBackgroundImage && request.UseAmbientBackground;
            settings.H1FontFamily = request.H1FontFamily!;
            settings.H1FontSize = Math.Clamp(request.H1FontSize, 36, 140);
            settings.H1Color = request.H1Color!.ToLowerInvariant();
            settings.H2FontFamily = request.H2FontFamily!;
            settings.H2FontSize = Math.Clamp(request.H2FontSize, 28, 96);
            settings.H2Color = request.H2Color!.ToLowerInvariant();
            settings.H3FontFamily = request.H3FontFamily!;
            settings.H3FontSize = Math.Clamp(request.H3FontSize, 20, 64);
            settings.H3Color = request.H3Color!.ToLowerInvariant();
            settings.ButtonColor = request.ButtonColor!;
            settings.ButtonTextColor = request.ButtonTextColor!;
            settings.PFontFamily = request.PFontFamily!;
            settings.PFontSize = Math.Clamp(request.PFontSize, 10, 40);
            settings.PColor = request.PColor!;
            settings.UpdatedUtc = DateTimeOffset.UtcNow;
            await _database.SaveChangesAsync(cancellationToken);

            return Ok(await CreateResponseAsync(settings, cancellationToken));
        }

        [Authorize]
        [RequestSizeLimit(MaximumRequestBytes)]
        [HttpPut("admin/background-image")]
        public async Task<IActionResult> ReplaceBackgroundImage(
            [FromForm] BrandingImageRequest request,
            CancellationToken cancellationToken)
        {
            if (request.File is null || request.File.Length == 0)
            {
                return BadRequest(new { message = "Choose a background image first." });
            }

            if (request.File.Length > MaximumImageBytes)
            {
                return BadRequest(new { message = "The background image cannot exceed 10 MB." });
            }

            var contentType = request.File.ContentType.Trim().ToLowerInvariant();
            if (contentType is not ("image/jpeg" or "image/png" or "image/webp" or "image/gif"))
            {
                return BadRequest(new { message = "Use a JPEG, PNG, WebP, or GIF image." });
            }

            byte[] imageData;
            await using (var stream = request.File.OpenReadStream())
            {
                using var memory = new MemoryStream();
                await stream.CopyToAsync(memory, cancellationToken);
                imageData = memory.ToArray();
            }

            var existingImages = await _database.MediaItems
                .Where(item => item.Usage == MediaUsage.PageBackground)
                .ToListAsync(cancellationToken);
            _database.MediaItems.RemoveRange(existingImages);

            var image = new MediaItem
            {
                Id = Guid.NewGuid(),
                ImageData = imageData,
                OriginalFileName = Path.GetFileName(request.File.FileName),
                ContentType = contentType,
                ByteLength = imageData.LongLength,
                Usage = MediaUsage.PageBackground,
                AltText = "Site background",
                FocalPointX = 50,
                FocalPointY = 50
            };
            _database.MediaItems.Add(image);

            var settings = await GetOrCreateSettingsAsync(cancellationToken);
            settings.BackgroundMediaItemId = image.Id;
            settings.UseBackgroundImage = true;
            settings.UseAmbientBackground = false;
            settings.UpdatedUtc = DateTimeOffset.UtcNow;
            await _database.SaveChangesAsync(cancellationToken);

            return Ok(await CreateResponseAsync(settings, cancellationToken));
        }

        [Authorize]
        [HttpDelete("admin/background-image")]
        public async Task<IActionResult> RemoveBackgroundImage(CancellationToken cancellationToken)
        {
            var settings = await GetOrCreateSettingsAsync(cancellationToken);
            var images = await _database.MediaItems
                .Where(item => item.Usage == MediaUsage.PageBackground)
                .ToListAsync(cancellationToken);

            _database.MediaItems.RemoveRange(images);
            settings.BackgroundMediaItemId = null;
            settings.UseBackgroundImage = false;
            settings.UseAmbientBackground = true;
            settings.UpdatedUtc = DateTimeOffset.UtcNow;
            await _database.SaveChangesAsync(cancellationToken);

            return Ok(await CreateResponseAsync(settings, cancellationToken));
        }

        private async Task<SiteBrandingSettings> GetOrCreateSettingsAsync(CancellationToken cancellationToken)
        {
            var settings = await _database.SiteBrandingSettings.SingleOrDefaultAsync(cancellationToken);
            if (settings is not null) return settings;

            settings = new SiteBrandingSettings { Id = 1 };
            _database.SiteBrandingSettings.Add(settings);
            await _database.SaveChangesAsync(cancellationToken);
            return settings;
        }

        private async Task<object> CreateResponseAsync(
            SiteBrandingSettings settings,
            CancellationToken cancellationToken)
        {
            var image = settings.BackgroundMediaItemId.HasValue
                ? await _database.MediaItems.AsNoTracking().SingleOrDefaultAsync(
                    item => item.Id == settings.BackgroundMediaItemId.Value &&
                            item.Usage == MediaUsage.PageBackground,
                    cancellationToken)
                : null;

            return new
            {
                CustomFonts = await GetCustomFontsAsync(cancellationToken),
                settings.BackgroundColor,
                settings.LogoTintEnabled,
                settings.LogoTintColor,
                settings.H1FontFamily,
                settings.H1FontSize,
                settings.H1Color,
                settings.H2FontFamily,
                settings.H2FontSize,
                settings.H2Color,
                settings.H3FontFamily,
                settings.H3FontSize,
                settings.H3Color,
                settings.ButtonColor,
                settings.ButtonTextColor,
                settings.PFontFamily,
                settings.PFontSize,
                settings.PColor,
                UseBackgroundImage = settings.UseBackgroundImage && image is not null,
                UseAmbientBackground = settings.UseAmbientBackground &&
                    !(settings.UseBackgroundImage && image is not null),
                BackgroundImage = image is null ? null : new
                {
                    image.Id,
                    image.Usage,
                    ContentUrl = $"/api/media/{image.Id}/content",
                    image.ContentType,
                    image.DisplayOrder,
                    image.AltText,
                    image.FocalPointX,
                    image.FocalPointY
                }
            };
        }

        [GeneratedRegex("^#[0-9a-fA-F]{6}$")]
        private static partial Regex HexColorPattern();
    }

    public sealed record LogoTintRequest(bool Enabled, string? Color);

    public sealed record BrandingSettingsRequest(
        string? BackgroundColor,
        bool UseBackgroundImage,
        bool UseAmbientBackground,
        string? H1FontFamily,
        int H1FontSize,
        string? H1Color,
        string? H2FontFamily,
        int H2FontSize,
        string? H2Color,
        string? H3FontFamily,
        int H3FontSize,
        string? H3Color,
        string? ButtonColor = "#356bd6",
        string? ButtonTextColor = "#ffffff",
        string? PFontFamily = "Arial",
        int PFontSize = 16,
        string? PColor = "#514252");

    public sealed class BrandingImageRequest
    {
        public IFormFile? File { get; set; }
    }
}
