using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace webappTemplate.Migrations
{
    /// <inheritdoc />
    public partial class ConfigurableHeader : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "HeaderSettings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "INTEGER", nullable: false)
                        .Annotation("Sqlite:Autoincrement", true),
                    Enabled = table.Column<bool>(type: "INTEGER", nullable: false),
                    ShowMenuLink = table.Column<bool>(type: "INTEGER", nullable: false),
                    Alignment = table.Column<string>(type: "TEXT", maxLength: 10, nullable: false),
                    InsetEnabled = table.Column<bool>(type: "INTEGER", nullable: false),
                    InsetPercent = table.Column<int>(type: "INTEGER", nullable: false),
                    ButtonsJson = table.Column<string>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_HeaderSettings", x => x.Id);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "HeaderSettings");
        }
    }
}
