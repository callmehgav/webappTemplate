using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using webappTemplate.Data;
using webappTemplate.Data.Models;
using webappTemplate.Services;

namespace webappTemplate.Controllers
{
    [ApiController]
    [Route("api/home-features")]
    public sealed class HomeFeaturesController : ControllerBase
    {
        private readonly AppDbContext _database;

        public HomeFeaturesController(AppDbContext database)
        {
            _database = database;
        }

        [HttpGet]
        public async Task<IActionResult> GetSettings(CancellationToken cancellationToken)
        {
            var settings = await GetOrCreateSettingsAsync(cancellationToken);
            return Ok(ToResponse(settings));
        }

        [Authorize]
        [HttpPut("admin/settings")]
        public async Task<IActionResult> UpdateSettings(
            [FromBody] HomeFeatureSettingsRequest request,
            CancellationToken cancellationToken)
        {
            if (request.HeroStyle is not null && request.HeroStyle is not ("logo-only" or "content" or "product"))
                return BadRequest(new { message = "Choose a valid hero style." });
            if (request.HeroProductBackgroundColor is { Length: > 0 } backgroundColor &&
                !System.Text.RegularExpressions.Regex.IsMatch(backgroundColor, "^#[0-9a-fA-F]{6}$"))
                return BadRequest(new { message = "Use a six-digit hex color for the product background." });
            if (request.HeroProductBackgroundOpacity is < 0 or > 100)
                return BadRequest(new { message = "Use a product background opacity between 0% and 100%." });
            if (request.HeroStyle is "content" or "product" &&
                (request.HeroTopText is not null || request.HeroBottomText is not null
                    ? string.IsNullOrWhiteSpace(request.HeroTopText) && string.IsNullOrWhiteSpace(request.HeroBottomText)
                    : string.IsNullOrWhiteSpace(request.HeroTitle)))
                return BadRequest(new { message = "Enter top or bottom hero text for the selected style." });
            if (request.HeroTopText?.Length > 250 || request.HeroBottomText?.Length > 250 ||
                request.HeroTopFontSize is < 12 or > 200 || request.HeroBottomFontSize is < 12 or > 200)
                return BadRequest(new { message = "Use hero text up to 250 characters and font sizes between 12 and 200 pixels." });
            var allowedFonts = new HashSet<string>(FontCatalog.BuiltIn, StringComparer.OrdinalIgnoreCase);
            var customFontIds = await _database.CustomFonts.AsNoTracking().Select(font => font.Id).ToListAsync(cancellationToken);
            allowedFonts.UnionWith(customFontIds.Select(id => $"custom-{id:N}"));
            if ((request.HeroTopFontFamily is not null && !allowedFonts.Contains(request.HeroTopFontFamily)) ||
                (request.HeroBottomFontFamily is not null && !allowedFonts.Contains(request.HeroBottomFontFamily)))
                return BadRequest(new { message = "Choose a built-in or imported font for each hero text block." });
            if (request.HeroButtons is { Count: > 4 } || request.HeroButtons?.Any(button =>
                button is null || string.IsNullOrWhiteSpace(button.Label) || button.Label.Length > 80 ||
                !ButtonDestination.IsValid(button.Destination)) == true)
                return BadRequest(new { message = "Use up to four hero buttons, each with a label (up to 80 characters) and a local route, #section, or http(s) URL." });
            if (request.MapEnabled && request.Locations is { Count: 0 })
                return BadRequest(new { message = "Add a location before enabling the map." });
            var youtubeUrl = request.YouTubeUrl?.Trim() ?? string.Empty;
            if (request.YouTubeEnabled && !IsValidYouTubeUrl(youtubeUrl))
            {
                return BadRequest(new { message = "Enter a valid YouTube URL before enabling the feature." });
            }

            if (request.MapEnabled &&
                (request.Latitude is < -90 or > 90 || request.Longitude is < -180 or > 180))
            {
                return BadRequest(new { message = "Enter valid latitude and longitude coordinates." });
            }

            if (request.Locations is { Count: > 20 } || request.Locations?.Any(l => !double.IsFinite(l.Latitude) || !double.IsFinite(l.Longitude) || l.Latitude is < -90 or > 90 || l.Longitude is < -180 or > 180) == true)
                return BadRequest(new { message = "Use up to 20 locations with valid coordinates." });
            if (request.Locations?.Any(location => !ValidLocationHours(location.Hours)) == true)
                return BadRequest(new { message = "Set all seven days for location hours, with valid opening and closing times. Closing must be after opening; mark closed days as Closed." });
            var settings = await GetOrCreateSettingsAsync(cancellationToken);
            settings.HeroStyle = request.HeroStyle ?? settings.HeroStyle;
            settings.HeroTopText = request.HeroTopText?.Trim() ?? settings.HeroTopText;
            settings.HeroBottomText = request.HeroBottomText?.Trim() ?? settings.HeroBottomText;
            settings.HeroTopFontFamily = request.HeroTopFontFamily ?? settings.HeroTopFontFamily;
            settings.HeroBottomFontFamily = request.HeroBottomFontFamily ?? settings.HeroBottomFontFamily;
            settings.HeroTopFontSize = request.HeroTopFontSize ?? settings.HeroTopFontSize;
            settings.HeroBottomFontSize = request.HeroBottomFontSize ?? settings.HeroBottomFontSize;
            settings.HeroProductAlt = Limit(request.HeroProductAlt?.Trim() ?? settings.HeroProductAlt, 250);
            settings.HeroProductBackgroundColor = request.HeroProductBackgroundColor?.ToLowerInvariant() ?? settings.HeroProductBackgroundColor;
            settings.HeroProductBackgroundOpacity = request.HeroProductBackgroundOpacity ?? settings.HeroProductBackgroundOpacity;
            settings.HeroEyebrow = Limit(request.HeroEyebrow?.Trim() ?? settings.HeroEyebrow, 150);
            settings.HeroTitle = Limit(request.HeroTitle?.Trim() ?? settings.HeroTitle, 250);
            settings.HeroDescription = Limit(request.HeroDescription?.Trim() ?? settings.HeroDescription, 1000);
            if (request.HeroButtons is not null)
                settings.HeroButtonsJson = JsonSerializer.Serialize(request.HeroButtons.Select(button =>
                    new HeroButton(button.Label!.Trim(), button.Destination!.Trim())));
            settings.ContactHeading = Limit(request.ContactHeading?.Trim() ?? settings.ContactHeading, 1000);
            settings.ContactEnabled = request.ContactEnabled ?? settings.ContactEnabled;
            settings.SocialEnabled = request.SocialEnabled ?? settings.SocialEnabled;
            settings.MapEyebrow = Limit(request.MapEyebrow?.Trim() ?? settings.MapEyebrow, 1000);
            settings.ServicesEyebrow = Limit(request.ServicesEyebrow?.Trim() ?? "What we offer", 1000);
            settings.ServicesHeading = Limit(request.ServicesHeading?.Trim() ?? "Made for memorable gatherings", 1000);
            settings.ServicesDescription = Limit(request.ServicesDescription?.Trim() ?? "Flexible spaces and thoughtful details for celebrations of every size.", 1000);
            settings.GalleryEyebrow = Limit(request.GalleryEyebrow?.Trim() ?? "A glimpse of the venue", 1000);
            settings.GalleryHeading = Limit(request.GalleryHeading?.Trim() ?? "Picture your day here", 1000);
            settings.CalendarEyebrow = Limit(request.CalendarEyebrow?.Trim() ?? "Plan ahead", 1000);
            settings.CalendarHeading = Limit(request.CalendarHeading?.Trim() ?? "Find a date that feels right", 1000);
            settings.CalendarDescription = Limit(request.CalendarDescription?.Trim() ?? "Browse current availability, then send the details you have in mind. We’ll help with the rest.", 1000);
            settings.SocialEyebrow = Limit(request.SocialEyebrow?.Trim() ?? settings.SocialEyebrow, 1000);
            settings.SocialHeading = Limit(request.SocialHeading?.Trim() ?? settings.SocialHeading, 1000);
            if (request.Locations is not null)
                settings.LocationsJson = JsonSerializer.Serialize(request.Locations.Select(l => new HomeMapLocation(Limit(l.Name?.Trim() ?? "", 150), Limit(l.Address?.Trim() ?? "", 500), l.Latitude, l.Longitude,
                    l.Hours?.OrderBy(hours => hours.DayOfWeek).ToList() ?? [])));
            settings.YouTubeEnabled = request.YouTubeEnabled;
            settings.YouTubeUrl = Limit(youtubeUrl, 500);
            settings.YouTubeHeading = Limit(Clean(request.YouTubeHeading, "Latest on YouTube"), 150);
            settings.ServicesEnabled = request.ServicesEnabled;
            settings.GalleryPreviewEnabled = request.GalleryPreviewEnabled;
            settings.CalendarPreviewEnabled = request.CalendarPreviewEnabled;
            settings.MapEnabled = request.MapEnabled;
            settings.LocationName = Limit(Clean(request.LocationName, "Find us"), 150);
            settings.LocationAddress = Limit(request.LocationAddress?.Trim() ?? string.Empty, 500);
            settings.Latitude = Math.Clamp(request.Latitude, -90, 90);
            settings.Longitude = Math.Clamp(request.Longitude, -180, 180);
            settings.MapZoom = Math.Clamp(request.MapZoom, 1, 19);
            settings.UpdatedUtc = DateTimeOffset.UtcNow;

            await _database.SaveChangesAsync(cancellationToken);
            return Ok(ToResponse(settings));
        }

        private async Task<HomeFeatureSettings> GetOrCreateSettingsAsync(CancellationToken cancellationToken)
        {
            var settings = await _database.HomeFeatureSettings.SingleOrDefaultAsync(cancellationToken);
            if (settings is not null) return settings;

            settings = new HomeFeatureSettings { Id = 1 };
            _database.HomeFeatureSettings.Add(settings);
            await _database.SaveChangesAsync(cancellationToken);
            return settings;
        }

        private static object ToResponse(HomeFeatureSettings settings) => new
        {
            settings.HeroStyle,
            settings.HeroProductAlt,
            settings.HeroProductBackgroundColor,
            settings.HeroProductBackgroundOpacity,
            settings.HeroEyebrow,
            settings.HeroTitle,
            settings.HeroTopText,
            settings.HeroBottomText,
            settings.HeroTopFontFamily,
            settings.HeroBottomFontFamily,
            settings.HeroTopFontSize,
            settings.HeroBottomFontSize,
            settings.HeroDescription,
            HeroButtons = JsonSerializer.Deserialize<List<HeroButton>>(settings.HeroButtonsJson),
            settings.YouTubeEnabled,
            settings.YouTubeUrl,
            settings.YouTubeHeading,
            settings.ServicesEnabled,
            settings.GalleryPreviewEnabled,
            settings.CalendarPreviewEnabled,
            settings.MapEnabled,
            settings.LocationName,
            settings.LocationAddress,
            settings.Latitude,
            settings.Longitude,
            settings.MapZoom,
            settings.ContactHeading,
            settings.ContactEnabled,
            settings.SocialEnabled,
            settings.MapEyebrow,
            settings.ServicesEyebrow,
            settings.ServicesHeading,
            settings.ServicesDescription,
            settings.GalleryEyebrow,
            settings.GalleryHeading,
            settings.CalendarEyebrow,
            settings.CalendarHeading,
            settings.CalendarDescription,
            settings.SocialEyebrow,
            settings.SocialHeading,
            Locations = JsonSerializer.Deserialize<List<HomeMapLocation>>(settings.LocationsJson)
        };

        private static bool ValidLocationHours(List<BusinessHours>? hours)
        {
            if (hours is null || hours.Count == 0) return true;
            if (hours.Count != 7 || hours.Any(day => day is null || day.DayOfWeek is < 0 or > 6) ||
                hours.Select(day => day.DayOfWeek).Distinct().Count() != 7) return false;
            return hours.All(day => day.IsClosed ||
                (TimeOnly.TryParseExact(day.Start, "HH:mm", System.Globalization.CultureInfo.InvariantCulture,
                    System.Globalization.DateTimeStyles.None, out var start) &&
                 TimeOnly.TryParseExact(day.End, "HH:mm", System.Globalization.CultureInfo.InvariantCulture,
                    System.Globalization.DateTimeStyles.None, out var end) && start < end));
        }

        private static bool IsValidYouTubeUrl(string value)
        {
            if (!Uri.TryCreate(value, UriKind.Absolute, out var uri) ||
                (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            {
                return false;
            }

            var host = uri.Host.ToLowerInvariant();
            return host == "youtu.be" || host.EndsWith(".youtu.be") ||
                   host == "youtube.com" || host.EndsWith(".youtube.com") ||
                   host == "youtube-nocookie.com" || host.EndsWith(".youtube-nocookie.com");
        }

        private static string Clean(string? value, string fallback) =>
            string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();

        private static string Limit(string value, int maxLength) =>
            value.Length <= maxLength ? value : value[..maxLength];
    }

    public sealed record HomeFeatureSettingsRequest(
        bool YouTubeEnabled,
        string? YouTubeUrl,
        string? YouTubeHeading,
        bool ServicesEnabled,
        bool GalleryPreviewEnabled,
        bool CalendarPreviewEnabled,
        bool MapEnabled,
        string? LocationName,
        string? LocationAddress,
        double Latitude,
        double Longitude,
        int MapZoom,
        string? ContactHeading = null,
        string? MapEyebrow = null,
        string? ServicesEyebrow = null,
        string? ServicesHeading = null,
        string? ServicesDescription = null,
        string? GalleryEyebrow = null,
        string? GalleryHeading = null,
        string? CalendarEyebrow = null,
        string? CalendarHeading = null,
        string? CalendarDescription = null,
        string? SocialEyebrow = null,
        string? SocialHeading = null,
        List<HomeMapLocation>? Locations = null,
        string? HeroStyle = null,
        string? HeroEyebrow = null,
        string? HeroTitle = null,
        string? HeroDescription = null,
        List<HeroButton>? HeroButtons = null,
        string? HeroProductAlt = null,
        string? HeroTopText = null,
        string? HeroBottomText = null,
        string? HeroTopFontFamily = null,
        string? HeroBottomFontFamily = null,
        int? HeroTopFontSize = null,
        int? HeroBottomFontSize = null,
        bool? ContactEnabled = null,
        bool? SocialEnabled = null,
        string? HeroProductBackgroundColor = null,
        int? HeroProductBackgroundOpacity = null);

    public sealed record HeroButton(string? Label, string? Destination);

    public sealed record HomeMapLocation(string? Name, string? Address, double Latitude, double Longitude, List<BusinessHours>? Hours = null);
}
