using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class ProductHeroBackground : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "HeroProductBackgroundColor",
                table: "HomeFeatureSettings",
                type: "TEXT",
                maxLength: 7,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "HeroProductBackgroundOpacity",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 90);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HeroProductBackgroundColor",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductBackgroundOpacity",
                table: "HomeFeatureSettings");
        }
    }
}
