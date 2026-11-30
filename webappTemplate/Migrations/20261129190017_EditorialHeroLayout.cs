using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class EditorialHeroLayout : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "HeroProductLayout",
                table: "HomeFeatureSettings",
                type: "TEXT",
                maxLength: 20,
                nullable: false,
                defaultValue: "split");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HeroProductLayout",
                table: "HomeFeatureSettings");
        }
    }
}
