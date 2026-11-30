using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class ProductShowcaseHero : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_MediaItems_Usage",
                table: "MediaItems");

            migrationBuilder.AddColumn<string>(
                name: "HeroProductAlt",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HeroProductHeading",
                table: "HomeFeatureSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<int>(
                name: "HeroProductScale",
                table: "HomeFeatureSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: 100);

            migrationBuilder.AddCheckConstraint(
                name: "CK_MediaItems_Usage",
                table: "MediaItems",
                sql: "\"Usage\" >= 0 AND \"Usage\" <= 10");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DELETE FROM \"MediaItems\" WHERE \"Usage\" = 10;");
            migrationBuilder.DropCheckConstraint(
                name: "CK_MediaItems_Usage",
                table: "MediaItems");

            migrationBuilder.DropColumn(
                name: "HeroProductAlt",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductHeading",
                table: "HomeFeatureSettings");

            migrationBuilder.DropColumn(
                name: "HeroProductScale",
                table: "HomeFeatureSettings");

            migrationBuilder.AddCheckConstraint(
                name: "CK_MediaItems_Usage",
                table: "MediaItems",
                sql: "\"Usage\" >= 0 AND \"Usage\" <= 9");
        }
    }
}
