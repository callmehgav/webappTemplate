using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class ConfigurableLogoTint : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "LogoTintColor",
                table: "SiteBrandingSettings",
                type: "TEXT",
                nullable: false,
                defaultValue: "#382015");

            migrationBuilder.AddColumn<bool>(
                name: "LogoTintEnabled",
                table: "SiteBrandingSettings",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LogoTintColor",
                table: "SiteBrandingSettings");

            migrationBuilder.DropColumn(
                name: "LogoTintEnabled",
                table: "SiteBrandingSettings");
        }
    }
}
