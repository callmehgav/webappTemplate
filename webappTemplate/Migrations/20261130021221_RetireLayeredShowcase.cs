using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class RetireLayeredShowcase : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HeroProductEdgeFade",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductHeading",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductLayout",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductPosition",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductScale",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductSideCenter",
                table: "HomeFeatureSettings");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "HeroProductEdgeFade",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "HeroProductHeading",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HeroProductLayout",
                table: "HomeFeatureSettings",
                type: "TEXT",
                maxLength: 20,
                nullable: false,
                defaultValue: "split");

            migrationBuilder.AddColumn<int>(
                name: "HeroProductPosition",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "HeroProductScale",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "HeroProductSideCenter",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 0);
        }
    }
}
