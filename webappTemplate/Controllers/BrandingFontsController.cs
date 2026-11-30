using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using webappTemplate.Data.Models;

namespace webappTemplate.Controllers;

public sealed partial class BrandingController
{
    private const long MaximumFontBytes = 5 * 1024 * 1024;
    private static string FontFamily(Guid id) => $"custom-{id:N}";

    private Task<List<CustomFontResponse>> GetCustomFontsAsync(CancellationToken cancellationToken) =>
        _database.CustomFonts.AsNoTracking().OrderBy(font => font.Name)
            .Select(font => new CustomFontResponse(font.Id, $"custom-{font.Id:N}", font.Name,
                $"/api/branding/fonts/{font.Id}/content", font.ContentType))
            .ToListAsync(cancellationToken);

    [HttpGet("fonts/{id:guid}/content")]
    public async Task<IActionResult> GetFontContent(Guid id, CancellationToken cancellationToken)
    {
        var font = await _database.CustomFonts.AsNoTracking().SingleOrDefaultAsync(font => font.Id == id, cancellationToken);
        if (font is null) return NotFound();
        Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        Response.Headers["X-Content-Type-Options"] = "nosniff";
        return File(font.FontData, font.ContentType);
    }

    [Authorize]
    [RequestSizeLimit(6 * 1024 * 1024)]
    [HttpPost("admin/fonts")]
    public async Task<IActionResult> UploadFont([FromForm] CustomFontRequest request, CancellationToken cancellationToken)
    {
        if (request.File is null || request.File.Length == 0 || request.File.Length > MaximumFontBytes)
            return BadRequest(new { message = "Choose a WOFF2, WOFF, TTF, or OTF font up to 5 MB." });
        var name = request.Name?.Trim() ?? string.Empty;
        if (name.Length is < 1 or > 80 || name.Any(char.IsControl))
            return BadRequest(new { message = "Enter a font name between 1 and 80 characters." });
        if (await _database.CustomFonts.CountAsync(cancellationToken) >= 30)
            return BadRequest(new { message = "Remove an unused custom font before uploading more (maximum 30)." });

        await using var stream = request.File.OpenReadStream();
        using var memory = new MemoryStream();
        await stream.CopyToAsync(memory, cancellationToken);
        var bytes = memory.ToArray();
        var extension = Path.GetExtension(request.File.FileName).ToLowerInvariant();
        // Infer MIME from the file signature instead of trusting the browser's upload MIME.
        var contentType = bytes.Length >= 12 ? extension switch
        {
            ".woff2" when bytes.AsSpan(0, 4).SequenceEqual("wOF2"u8) => "font/woff2",
            ".woff" when bytes.AsSpan(0, 4).SequenceEqual("wOFF"u8) => "font/woff",
            ".otf" when bytes.AsSpan(0, 4).SequenceEqual("OTTO"u8) => "font/otf",
            ".ttf" when bytes.AsSpan(0, 4).SequenceEqual(new byte[] { 0, 1, 0, 0 }) => "font/ttf",
            _ => null
        } : null;
        if (contentType is null)
            return BadRequest(new { message = "The file is not a supported WOFF2, WOFF, TTF, or OTF font." });

        _database.CustomFonts.Add(new CustomFont { Name = name, FontData = bytes, ContentType = contentType, ByteLength = bytes.LongLength });
        var settings = await GetOrCreateSettingsAsync(cancellationToken);
        await _database.SaveChangesAsync(cancellationToken);
        return Ok(await CreateResponseAsync(settings, cancellationToken));
    }

    [Authorize]
    [HttpDelete("admin/fonts/{id:guid}")]
    public async Task<IActionResult> RemoveFont(Guid id, CancellationToken cancellationToken)
    {
        var font = await _database.CustomFonts.SingleOrDefaultAsync(font => font.Id == id, cancellationToken);
        if (font is null) return NotFound();
        var settings = await GetOrCreateSettingsAsync(cancellationToken);
        var family = FontFamily(id);
        var hero = await _database.HomeFeatureSettings.AsNoTracking().SingleOrDefaultAsync(cancellationToken);
        if (new[] { settings.H1FontFamily, settings.H2FontFamily, settings.H3FontFamily, settings.PFontFamily }
            .Contains(family, StringComparer.OrdinalIgnoreCase) ||
            (hero is not null && new[] { hero.HeroTopFontFamily, hero.HeroBottomFontFamily }.Contains(family, StringComparer.OrdinalIgnoreCase)))
            return Conflict(new { message = "This font is in use. Choose another font and save the hero or typography before removing it." });
        _database.CustomFonts.Remove(font);
        await _database.SaveChangesAsync(cancellationToken);
        return Ok(await CreateResponseAsync(settings, cancellationToken));
    }
}

public sealed record CustomFontResponse(Guid Id, string Family, string Name, string ContentUrl, string ContentType);
public sealed class CustomFontRequest
{
    public string? Name { get; set; }
    public IFormFile? File { get; set; }
}
