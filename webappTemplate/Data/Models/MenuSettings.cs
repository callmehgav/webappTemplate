namespace webappTemplate.Data.Models
{
    public sealed class MenuSettings
    {
        public int Id { get; set; }
        public bool Enabled { get; set; }
        public bool FeaturedEnabled { get; set; } = true;
        public string Heading { get; set; } = "Menu";
        public string Eyebrow { get; set; } = "Explore our selection";
        public string Description { get; set; } = string.Empty;
        public string FeaturedHeading { get; set; } = "Featured selections";
        public int FeaturedLimit { get; set; } = 6;
        public string CurrencyCode { get; set; } = "USD";
    }
}
