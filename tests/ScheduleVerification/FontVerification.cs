using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using webappTemplate.Controllers;
using webappTemplate.Data;
using webappTemplate.Services;

static class FontVerification
{
    public static async Task Run(AppDbContext database)
    {
        if (FontCatalog.BuiltIn.Length != 67 || FontCatalog.BuiltIn.Distinct().Count() != 67)
            throw new Exception("Bundled and system font catalog is incomplete.");
        var branding = new BrandingController(database);
        var hero = new HomeFeaturesController(database);
        foreach (var family in FontCatalog.BuiltIn)
        {
            var request = new BrandingSettingsRequest("#ffffff", false, false,
                family, 88, "#111111", family, 58, "#111111", family, 30, "#111111", PFontFamily: family);
            if (await branding.UpdateSettings(request, default) is not OkObjectResult)
                throw new Exception($"Typography rejected {family}");
            var heroRequest = new HomeFeatureSettingsRequest(false, null, null, false, false, false,
                false, null, null, 0, 0, 12, HeroStyle: "content", HeroTopText: "Welcome",
                HeroTopFontFamily: family, HeroBottomFontFamily: family);
            if (await hero.UpdateSettings(heroRequest, default) is not OkObjectResult)
                throw new Exception($"Hero rejected {family}");
            database.ChangeTracker.Clear();
            var saved = await database.SiteBrandingSettings.AsNoTracking().SingleAsync();
            var savedHero = await database.HomeFeatureSettings.AsNoTracking().SingleAsync();
            if (saved.H1FontFamily != family || saved.PFontFamily != family || savedHero.HeroTopFontFamily != family)
                throw new Exception($"Font selection did not persist: {family}");
        }
        var invalid = new BrandingSettingsRequest("#ffffff", false, false,
            "unknown font", 88, "#111111", "Georgia", 58, "#111111", "Georgia", 30, "#111111");
        if (await branding.UpdateSettings(invalid, default) is not BadRequestObjectResult)
            throw new Exception("Unknown fonts should still be rejected.");
        Console.WriteLine("PASS: All 50 bundled fonts and 17 legacy system fonts save and reload in typography and hero settings; unknown fonts are rejected.");
    }
}
