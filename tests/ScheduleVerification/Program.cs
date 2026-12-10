using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using webappTemplate.Controllers;
using webappTemplate.Data;
using webappTemplate.Data.Models;
using webappTemplate.Services;

// Run: dotnet run --project tests/ScheduleVerification --configuration CalendarVerification
await using var connection = new SqliteConnection("Data Source=:memory:");
await connection.OpenAsync();
await using var database = new AppDbContext(new DbContextOptionsBuilder<AppDbContext>().UseSqlite(connection).Options);
await database.Database.MigrateAsync();
var controller = new ScheduleController(database, new NoEmail(), NullLogger<ScheduleController>.Instance);
var start = new DateTimeOffset(2026, 12, 8, 9, 0, 0, TimeSpan.Zero);
var end = start.AddHours(1);

ScheduleEventRequest Request(string title, string type = "Other", bool hide = false) =>
    new(title, type, "Community", "#356bd6", start, end, false, "Private customer notes", hide);
async Task<ScheduleEvent> Create(ScheduleEventRequest request) =>
    (ScheduleEvent)((OkObjectResult)await controller.CreateEvent(request, default)).Value!;
void Check(bool condition, string message)
{
    if (!condition) throw new Exception(message);
    Console.WriteLine($"PASS: {message}");
}
JsonElement Body(IActionResult result) => JsonSerializer.SerializeToElement(((OkObjectResult)result).Value);

var publicEvent = await Create(Request("Public coffee tasting"));
Check(!publicEvent.HideEvent, "New events default to public");
var hiddenEvent = await Create(Request("Private appointment", hide: true));
Check(hiddenEvent.HideEvent, "Ordinary events can be hidden");
var closed = await Create(Request("Closed for maintenance", "cLoSeD", true));
var holiday = await Create(Request("Winter holiday", "Holiday", true));
Check(!closed.HideEvent && !holiday.HideEvent, "Closed and Holiday override attempts to hide them");
Check(closed.IsAllDay && closed.IsBlocked && holiday.IsAllDay && holiday.IsBlocked,
    "Closed and Holiday events block their dates");

// Also test legacy data where the hidden flag is set directly on closures.
closed.HideEvent = holiday.HideEvent = true;
await database.SaveChangesAsync();
var events = Body(await controller.GetEvents(start.AddDays(-1), end.AddDays(1), default));
var publicJson = events.GetRawText();
Check(events.GetArrayLength() == 3, "Public endpoint omits hidden events and includes all closures");
Check(publicJson.Contains("Public coffee tasting") && publicJson.Contains("Winter holiday"),
    "Public events retain their real titles");
Check(!publicJson.Contains("Private appointment") && !publicJson.Contains("Private customer notes"),
    "Public endpoint does not disclose hidden event titles or private notes");
var availability = Body(await controller.GetAvailability(start.AddDays(-1), end.AddDays(1), default));
Check(availability.GetArrayLength() == 4, "Hidden events still reserve their booking intervals");
Check(availability.EnumerateArray().All(item => item.EnumerateObject().Count() == 2),
    "Availability exposes only start and end times");
await controller.UpdateEvent(hiddenEvent.Id, Request("Now public"), default);
events = Body(await controller.GetEvents(start.AddDays(-1), end.AddDays(1), default));
Check(events.GetArrayLength() == 4 && events.GetRawText().Contains("Now public"),
    "An existing hidden event can be made public again");

await GuestVerification.Run(database);
await PasswordVerification.Run(database);
await FontVerification.Run(database);

sealed class NoEmail : IEmailService
{
    public Task SendAsync(string subject, string htmlBody, string replyTo, CancellationToken cancellationToken = default) =>
        throw new InvalidOperationException("Verification must not send email.");
    public Task SendToAsync(string recipient, string subject, string htmlBody, string replyTo, CancellationToken cancellationToken = default) =>
        throw new InvalidOperationException("Verification must not send email.");
}
