using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using webappTemplate.Data;
using webappTemplate.Data.Models;

namespace webappTemplate.Controllers
{
    [ApiController]
    [Route("api/menu")]
    public sealed class MenuController : ControllerBase
    {
        private const long MaximumImageBytes = 10 * 1024 * 1024;
        private const long MaximumRequestBytes = 11 * 1024 * 1024;
        private readonly AppDbContext _database;

        public MenuController(AppDbContext database)
        {
            _database = database;
        }

        [HttpGet]
        public async Task<IActionResult> GetPublic(CancellationToken cancellationToken)
        {
            var items = await _database.MenuEntries
                .AsNoTracking()
                .Include(item => item.MediaItem)
                .Where(item => item.IsVisible)
                .OrderBy(item => item.DisplayOrder)
                .ThenBy(item => item.Title)
                .ToListAsync(cancellationToken);

            var settings = await GetSettingsAsync(cancellationToken);
            return Ok(new { Settings = settings, Items = settings.Enabled ? items.Select(ToResponse) : Enumerable.Empty<object>() });
        }

        private async Task<MenuSettings> GetSettingsAsync(CancellationToken cancellationToken)
        {
            var settings = await _database.MenuSettings.SingleOrDefaultAsync(cancellationToken);
            if (settings is not null) return settings;
            settings = new MenuSettings { Id = 1 };
            _database.MenuSettings.Add(settings);
            await _database.SaveChangesAsync(cancellationToken);
            return settings;
        }

        [Authorize]
        [HttpPut("admin/settings")]
        public async Task<IActionResult> UpdateSettings([FromBody] MenuSettingsRequest request, CancellationToken cancellationToken)
        {
            var currency = request.CurrencyCode.Trim().ToUpperInvariant();
            if (currency.Length != 3 || currency.Any(c => c < 'A' || c > 'Z'))
                return BadRequest(new { message = "Enter a three-letter currency code, such as USD or EUR." });
            if (string.IsNullOrWhiteSpace(request.Heading) || request.Heading.Length > 150 ||
                string.IsNullOrWhiteSpace(request.FeaturedHeading) || request.FeaturedHeading.Length > 150 ||
                (request.Eyebrow?.Length ?? 0) > 150 || (request.Description?.Length ?? 0) > 1000 || request.FeaturedLimit is < 1 or > 12)
                return BadRequest(new { message = "Enter menu and featured headings, descriptions up to 1,000 characters, and a featured limit from 1 to 12." });
            var settings = await GetSettingsAsync(cancellationToken);
            settings.Enabled = request.Enabled;
            settings.FeaturedEnabled = request.FeaturedEnabled;
            settings.Heading = request.Heading.Trim();
            settings.Eyebrow = request.Eyebrow?.Trim() ?? string.Empty;
            settings.Description = request.Description?.Trim() ?? string.Empty;
            settings.FeaturedHeading = request.FeaturedHeading.Trim();
            settings.FeaturedLimit = request.FeaturedLimit;
            settings.CurrencyCode = currency;
            await _database.SaveChangesAsync(cancellationToken);
            return Ok(settings);
        }

        [Authorize]
        [HttpGet("admin")]
        public async Task<IActionResult> GetAdmin(CancellationToken cancellationToken)
        {
            var items = await _database.MenuEntries
                .AsNoTracking()
                .Include(item => item.MediaItem)
                .OrderBy(item => item.DisplayOrder)
                .ThenBy(item => item.Title)
                .ToListAsync(cancellationToken);

            var settings = await GetSettingsAsync(cancellationToken);
            return Ok(new { Settings = settings, Items = items.Select(ToResponse) });
        }

        [Authorize]
        [HttpPost("admin")]
        public async Task<IActionResult> Create(
            [FromBody] MenuEntryRequest request,
            CancellationToken cancellationToken)
        {
            var error = Validate(request);
            if (error is not null) return BadRequest(new { message = error });

            var item = new MenuEntry { Id = Guid.NewGuid() };
            Apply(item, request);
            _database.MenuEntries.Add(item);
            await _database.SaveChangesAsync(cancellationToken);
            return StatusCode(StatusCodes.Status201Created, ToResponse(item));
        }

        [Authorize]
        [HttpPut("admin/{id:guid}")]
        public async Task<IActionResult> Update(
            Guid id,
            [FromBody] MenuEntryRequest request,
            CancellationToken cancellationToken)
        {
            var error = Validate(request);
            if (error is not null) return BadRequest(new { message = error });

            var item = await _database.MenuEntries
                .Include(value => value.MediaItem)
                .SingleOrDefaultAsync(value => value.Id == id, cancellationToken);
            if (item is null) return NotFound(new { message = "Menu item was not found." });

            Apply(item, request);
            await _database.SaveChangesAsync(cancellationToken);
            return Ok(ToResponse(item));
        }

        [Authorize]
        [RequestSizeLimit(MaximumRequestBytes)]
        [HttpPut("admin/{id:guid}/image")]
        public async Task<IActionResult> ReplaceImage(
            Guid id,
            [FromForm] MenuImageRequest request,
            CancellationToken cancellationToken)
        {
            var item = await _database.MenuEntries
                .Include(value => value.MediaItem)
                .SingleOrDefaultAsync(value => value.Id == id, cancellationToken);
            if (item is null) return NotFound(new { message = "Menu item was not found." });
            if (request.File is null || request.File.Length == 0)
                return BadRequest(new { message = "Choose a menu item image first." });
            if (request.File.Length > MaximumImageBytes)
                return BadRequest(new { message = "The menu item image cannot exceed 10 MB." });

            var contentType = request.File.ContentType.Trim().ToLowerInvariant();
            if (contentType is not ("image/jpeg" or "image/png" or "image/webp" or "image/gif"))
                return BadRequest(new { message = "Use a JPEG, PNG, WebP, or GIF image." });

            byte[] imageData;
            await using (var stream = request.File.OpenReadStream())
            {
                using var memory = new MemoryStream();
                await stream.CopyToAsync(memory, cancellationToken);
                imageData = memory.ToArray();
            }

            var previousImage = item.MediaItem;
            var image = new MediaItem
            {
                Id = Guid.NewGuid(),
                ImageData = imageData,
                OriginalFileName = Path.GetFileName(request.File.FileName),
                ContentType = contentType,
                ByteLength = imageData.LongLength,
                Usage = MediaUsage.Other,
                AltText = item.Title,
                FocalPointX = 50,
                FocalPointY = 50
            };

            _database.MediaItems.Add(image);
            item.MediaItemId = image.Id;
            item.MediaItem = image;
            item.UpdatedUtc = DateTimeOffset.UtcNow;
            if (previousImage is not null) _database.MediaItems.Remove(previousImage);
            await _database.SaveChangesAsync(cancellationToken);
            return Ok(ToResponse(item));
        }

        [Authorize]
        [HttpDelete("admin/{id:guid}/image")]
        public async Task<IActionResult> RemoveImage(Guid id, CancellationToken cancellationToken)
        {
            var item = await _database.MenuEntries
                .Include(value => value.MediaItem)
                .SingleOrDefaultAsync(value => value.Id == id, cancellationToken);
            if (item is null) return NotFound(new { message = "Menu item was not found." });

            var image = item.MediaItem;
            item.MediaItemId = null;
            item.MediaItem = null;
            item.UpdatedUtc = DateTimeOffset.UtcNow;
            if (image is not null) _database.MediaItems.Remove(image);
            await _database.SaveChangesAsync(cancellationToken);
            return Ok(new { success = true });
        }

        [Authorize]
        [HttpDelete("admin/{id:guid}")]
        public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
        {
            var item = await _database.MenuEntries
                .Include(value => value.MediaItem)
                .SingleOrDefaultAsync(value => value.Id == id, cancellationToken);
            if (item is null) return NotFound(new { message = "Menu item was not found." });

            if (item.MediaItem is not null) _database.MediaItems.Remove(item.MediaItem);
            _database.MenuEntries.Remove(item);
            await _database.SaveChangesAsync(cancellationToken);
            return Ok(new { success = true });
        }

        private static object ToResponse(MenuEntry item) => new
        {
            item.Id,
            item.Title,
            item.Summary,
            item.Category,
            item.Price,
            item.IsFeatured,
            item.DisplayOrder,
            item.IsVisible,
            Image = item.MediaItem is null ? null : new
            {
                item.MediaItem.Id,
                ContentUrl = $"/api/media/{item.MediaItem.Id}/content",
                item.MediaItem.ContentType,
                item.MediaItem.AltText,
                item.MediaItem.FocalPointX,
                item.MediaItem.FocalPointY
            }
        };

        private static void Apply(MenuEntry item, MenuEntryRequest request)
        {
            item.Title = request.Title.Trim();
            item.Summary = request.Summary?.Trim() ?? string.Empty;
            item.Category = string.IsNullOrWhiteSpace(request.Category) ? "General" : request.Category.Trim();
            item.Price = request.Price;
            item.IsFeatured = request.IsFeatured;
            item.DisplayOrder = request.DisplayOrder;
            item.IsVisible = request.IsVisible;
            item.UpdatedUtc = DateTimeOffset.UtcNow;
        }

        private static string? Validate(MenuEntryRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Title)) return "Enter a menu item title.";
            if (request.Title.Trim().Length > 150) return "The menu item title cannot exceed 150 characters.";

            if ((request.Summary?.Trim().Length ?? 0) > 1000) return "The menu item description cannot exceed 1000 characters.";
            if (request.Price < 0 || request.Price > 1000000 || decimal.Round(request.Price, 2) != request.Price) return "Enter a price from 0 to 1,000,000 with up to two decimal places.";
            if ((request.Category?.Length ?? 0) > 80) return "Categories cannot exceed 80 characters.";
            return null;
        }
    }

    public sealed record MenuEntryRequest(
        string Title,
        string? Summary,
        int DisplayOrder,
        bool IsVisible,
        string? Category,
        decimal Price,
        bool IsFeatured);

    public sealed record MenuSettingsRequest(bool Enabled, bool FeaturedEnabled, string Heading, string? Eyebrow, string? Description, string FeaturedHeading, int FeaturedLimit, string CurrencyCode);

    public sealed class MenuImageRequest
    {
        public IFormFile? File { get; set; }
    }
}
