namespace webappTemplate.Services;

/// <summary>Destinations shared by the configurable header and hero buttons.</summary>
public static class ButtonDestination
{
    public static bool IsValid(string? value)
    {
        var destination = value?.Trim();
        if (string.IsNullOrEmpty(destination) || destination.Length > 500 ||
            destination.Any(char.IsWhiteSpace) || destination.Any(char.IsControl) || destination.Contains('\\'))
            return false;
        if (destination.StartsWith('#')) return destination.Length > 1;
        if (destination.StartsWith('/')) return !destination.StartsWith("//");
        return Uri.TryCreate(destination, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttps || uri.Scheme == Uri.UriSchemeHttp) &&
            !string.IsNullOrEmpty(uri.Host) && string.IsNullOrEmpty(uri.UserInfo);
    }
}
