using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class IndependentHeroText : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "HeroBottomFontFamily",
                table: "HomeFeatureSettings",
                type: "TEXT",
                maxLength: 100,
                nullable: false,
                defaultValue: "Georgia");

            migrationBuilder.AddColumn<int>(
                name: "HeroBottomFontSize",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 88);

            migrationBuilder.AddColumn<string>(
                name: "HeroBottomText",
                table: "HomeFeatureSettings",
                type: "TEXT",
                maxLength: 250,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HeroTopFontFamily",
                table: "HomeFeatureSettings",
                type: "TEXT",
                maxLength: 100,
                nullable: false,
                defaultValue: "Georgia");

            migrationBuilder.AddColumn<int>(
                name: "HeroTopFontSize",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 88);

            migrationBuilder.AddColumn<string>(
                name: "HeroTopText",
                table: "HomeFeatureSettings",
                type: "TEXT",
                maxLength: 250,
                nullable: false,
                defaultValue: "");

            migrationBuilder.Sql("""
                UPDATE HomeFeatureSettings
                SET HeroTopText = CASE
                    WHEN HeroStyle = 'product' AND HeroProductLayout <> 'layered'
                    THEN COALESCE(NULLIF(HeroProductHeading, ''), HeroTitle)
                    ELSE HeroTitle END,
                    HeroTopFontFamily = COALESCE((SELECT H1FontFamily FROM SiteBrandingSettings WHERE Id = 1), 'Georgia'),
                    HeroBottomFontFamily = COALESCE((SELECT H1FontFamily FROM SiteBrandingSettings WHERE Id = 1), 'Georgia'),
                    HeroTopFontSize = COALESCE((SELECT H1FontSize FROM SiteBrandingSettings WHERE Id = 1), 88),
                    HeroBottomFontSize = COALESCE((SELECT H1FontSize FROM SiteBrandingSettings WHERE Id = 1), 88);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HeroBottomFontFamily",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroBottomFontSize",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroBottomText",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroTopFontFamily",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroTopFontSize",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroTopText",
                table: "HomeFeatureSettings");
        }
    }
}
