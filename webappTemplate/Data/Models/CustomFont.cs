namespace webappTemplate.Data.Models;

public sealed class CustomFont
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string Name { get; set; }
    public required byte[] FontData { get; set; }
    public required string ContentType { get; set; }
    public long ByteLength { get; set; }
}
