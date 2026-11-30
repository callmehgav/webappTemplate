using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class HeroStyleSelection : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "HeroButtonsJson",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "HeroDescription",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HeroEyebrow",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HeroStyle",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "logo-only");

            migrationBuilder.AddColumn<string>(
                name: "HeroTitle",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HeroButtonsJson",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroDescription",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroEyebrow",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroStyle",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroTitle",
                table: "HomeFeatureSettings");
        }
    }
}
