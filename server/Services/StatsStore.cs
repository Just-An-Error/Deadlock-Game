using Microsoft.Data.Sqlite;

namespace Soulspire.Server.Services;

/// <summary>
/// Anonymous aggregate counters in SQLite (data/souls.db, table guess_counts).
/// Best-effort by design: failures are logged and swallowed so gameplay never fails.
/// </summary>
public sealed class StatsStore
{
    private readonly ILogger<StatsStore> _logger;
    private readonly string _connectionString;

    public StatsStore(ILogger<StatsStore> logger, IHostEnvironment env)
    {
        _logger = logger;
        var dir = Path.Combine(env.ContentRootPath, "data");
        Directory.CreateDirectory(dir);
        var dbPath = Path.Combine(dir, "souls.db");
        _connectionString = new SqliteConnectionStringBuilder { DataSource = dbPath, Mode = SqliteOpenMode.ReadWriteCreate }.ToString();
        EnsureTable();
    }

    private void EnsureTable()
    {
        try
        {
            using var conn = Open();
            using var cmd = conn.CreateCommand();
            cmd.CommandText = """
                CREATE TABLE IF NOT EXISTS guess_counts (
                    date TEXT NOT NULL,
                    entity_id TEXT NOT NULL,
                    count INTEGER NOT NULL,
                    PRIMARY KEY (date, entity_id)
                );
                """;
            cmd.ExecuteNonQuery();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to ensure guess_counts table");
        }
    }

    private SqliteConnection Open()
    {
        var conn = new SqliteConnection(_connectionString);
        conn.Open();
        return conn;
    }

    /// <summary>UPSERT (accumulates counts when the same (date, entity_id) row exists). Never throws.</summary>
    public void RecordCompletion(string date, IEnumerable<string> entityIds)
    {
        try
        {
            using var conn = Open();
            using var tx = conn.BeginTransaction();
            using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = """
                INSERT INTO guess_counts (date, entity_id, count)
                VALUES ($date, $entityId, 1)
                ON CONFLICT (date, entity_id) DO UPDATE SET count = count + 1;
                """;
            cmd.Parameters.AddWithValue("$date", date);
            var entityParam = cmd.Parameters.Add("$entityId", SqliteType.Text);
            cmd.Prepare();

            foreach (var entityId in entityIds)
            {
                // One UPSERT per occurrence: repeats within the same completion accumulate
                // via ON CONFLICT (count = count + 1), they are not deduplicated.
                entityParam.Value = entityId;
                cmd.ExecuteNonQuery();
            }
            tx.Commit();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to record completion stats for {Date}", date);
        }
    }
}
