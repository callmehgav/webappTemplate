using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using webappTemplate.Data;
using webappTemplate.Data.Models;
using webappTemplate.Services;

namespace webappTemplate.Controllers;

[ApiController]
[Route("api/header")]
public sealed class HeaderController(AppDbContext database) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetSettings(CancellationToken cancellationToken) =>
        Ok(ToResponse(await GetOrCreateAsync(cancellationToken)));

    [Authorize]
    [HttpPut("admin/settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] HeaderSettingsRequest request, CancellationToken cancellationToken)
    {
        if (request.Alignment is not ("center" or "right") || request.InsetPercent is < 0 or > 100)
            return BadRequest(new { message = "Choose centered or right-aligned navigation and an inset between 0% and 100%." });
        if (request.Buttons is null || request.Buttons.Count > 8 || request.Buttons.Any(button =>
            button is null || string.IsNullOrWhiteSpace(button.Label) || button.Label.Length > 60 || !ButtonDestination.IsValid(button.Destination)))
            return BadRequest(new { message = "Use up to eight buttons with a label (up to 60 characters) and a local route, #section, or http(s) URL." });
        var settings = await GetOrCreateAsync(cancellationToken);
        settings.Enabled = request.Enabled;
        settings.Alignment = request.Alignment;
        settings.InsetEnabled = request.InsetEnabled;
        settings.InsetPercent = request.InsetPercent;
        settings.ButtonsJson = JsonSerializer.Serialize(request.Buttons.Select(button =>
            new HeaderButton(button.Label!.Trim(), button.Destination!.Trim(), button.Enabled)));
        await database.SaveChangesAsync(cancellationToken);
        return Ok(ToResponse(settings));
    }

    private async Task<HeaderSettings> GetOrCreateAsync(CancellationToken cancellationToken)
    {
        var settings = await database.HeaderSettings.SingleOrDefaultAsync(cancellationToken);
        if (settings is not null) return settings;
        settings = new HeaderSettings { Id = 1 };
        database.HeaderSettings.Add(settings);
        await database.SaveChangesAsync(cancellationToken);
        return settings;
    }

    private static object ToResponse(HeaderSettings settings) => new
    {
        settings.Enabled, settings.Alignment, settings.InsetEnabled, settings.InsetPercent,
        Buttons = JsonSerializer.Deserialize<List<HeaderButton>>(settings.ButtonsJson)
    };

}

public sealed record HeaderButton(string? Label, string? Destination, bool Enabled);
public sealed record HeaderSettingsRequest(bool Enabled, string Alignment,
    bool InsetEnabled, int InsetPercent, List<HeaderButton>? Buttons);
