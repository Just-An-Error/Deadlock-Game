using System.Net.Http.Json;
using Microsoft.Data.Sqlite;

namespace Soulspire.Server.Tests;

/// <summary>
/// Proves the stats endpoint really persisted rows into SQLite (a 204 alone could hide a
/// swallowed DB error). Reads server/data/souls.db written by ApiIntegrationTests runs.
/// </summary>
public class StatsPersistenceTests : IClassFixture<SoulspireTestFactory>
{
    private readonly SoulspireTestFactory _factory;

    public StatsPersistenceTests(SoulspireTestFactory factory) => _factory = factory;

    private static string DbPath()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "server", "data", "souls.db")))
            dir = dir.Parent;
        if (dir is null)
            throw new FileNotFoundException("Could not locate server/data/souls.db from test base directory.");
        return Path.Combine(dir.FullName, "server", "data", "souls.db");
    }

    [Fact]
    public async Task Complete_appends_rows_into_guess_counts()
    {
        var client = _factory.CreateClient();
        var stamp = DateTime.UtcNow.Ticks.ToString();
        var date = $"20{stamp[^8..^6]}-{stamp[^6..^4]}-{stamp[^4..]}"; // unique-ish UTC-looking date key

        var response = await client.PostAsJsonAsync("/api/stats/complete", new
        {
            date,
            altitude = 2650,
            entries = new[]
            {
                new { index = 0, entityId = "hero-abrams", tier = 1 },
                new { index = 1, entityId = "hero-abrams", tier = 1 }, // same id twice → count 2
                new { index = 2, entityId = "boss-romeo", tier = 4 },
            },
        });
        Assert.Equal(System.Net.HttpStatusCode.NoContent, response.StatusCode);

        await using var conn = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = DbPath(), Mode = SqliteOpenMode.ReadOnly }.ToString());
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT count FROM guess_counts WHERE date = $d AND entity_id = $e";
        cmd.Parameters.AddWithValue("$d", date);
        cmd.Parameters.AddWithValue("$e", "hero-abrams");
        var count = Convert.ToInt64(cmd.ExecuteScalar());
        Assert.Equal(2, count);
    }
}
