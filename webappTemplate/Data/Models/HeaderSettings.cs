namespace webappTemplate.Data.Models;

public sealed class HeaderSettings
{
    public int Id { get; set; }
    public bool Enabled { get; set; } = true;
    public string Alignment { get; set; } = "right";
    public bool InsetEnabled { get; set; }
    public int InsetPercent { get; set; } = 50;
    public string ButtonsJson { get; set; } = "[]";
}
