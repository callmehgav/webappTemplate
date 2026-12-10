using System.Text.Json;

namespace webappTemplate.Services;

public static class FontCatalog
{
    // Embed the catalog used by Angular so API validation and all pickers agree.
    public static readonly string[] BuiltIn = LoadFonts();

    private static string[] LoadFonts()
    {
        using var stream = typeof(FontCatalog).Assembly
            .GetManifestResourceStream("webappTemplate.FontCatalog.json")
            ?? throw new InvalidOperationException("The bundled font catalog is missing.");
        using var catalog = JsonDocument.Parse(stream);
        return catalog.RootElement.GetProperty("fonts").EnumerateArray()
            .Select(font => font.GetProperty("family").GetString()!)
            .Concat(catalog.RootElement.GetProperty("systemFonts").EnumerateArray().Select(font => font.GetString()!))
            .ToArray();
    }
}
