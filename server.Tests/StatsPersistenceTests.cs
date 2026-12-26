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
        var date = new DateOnly(2099, 1, 1)
            .AddDays((int)(DateTime.UtcNow.Ticks % 36500))
            .ToString("yyyy-MM-dd");

        var before = ReadCount(date, "hero-abrams");

        var response = await client.PostAsJsonAsync("/api/stats/complete", new
        {
            date,
            altitude = 2650,
            entries = new[]
            {
                new { index = 0, entityId = "hero-abrams", tier = 1 },
                new { index = 1, entityId = "hero-abrams", tier = 1 }, // same id twice → count +2
                new { index = 2, entityId = "boss-romeo", tier = 4 },
            },
        });
        Assert.Equal(System.Net.HttpStatusCode.NoContent, response.StatusCode);

        Assert.Equal(before + 2, ReadCount(date, "hero-abrams"));
    }

    private static long ReadCount(string date, string entityId)
    {
        if (!File.Exists(DbPath())) return 0;
        using var conn = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = DbPath(), Mode = SqliteOpenMode.ReadOnly }.ToString());
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT count FROM guess_counts WHERE date = $d AND entity_id = $e";
        cmd.Parameters.AddWithValue("$d", date);
        cmd.Parameters.AddWithValue("$e", entityId);
        var result = cmd.ExecuteScalar();
        return result is null || result is DBNull ? 0 : Convert.ToInt64(result);
    }
}
