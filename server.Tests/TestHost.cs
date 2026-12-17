using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Soulspire.Server.Tests;

/// <summary>Loads the real dataset from server/Data/entity-data.json for pool/matcher tests.</summary>
public static class TestDataset
{
    private static readonly Lazy<Models.DatasetFile> Lazy = new(() =>
    {
        var path = FindDataset();
        var json = File.ReadAllText(path, Encoding.UTF8);
        var data = JsonSerializer.Deserialize<Models.DatasetFile>(json, new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            ReadCommentHandling = JsonCommentHandling.Skip,
            AllowTrailingCommas = true,
        });
        return data ?? new Models.DatasetFile();
    });

    public static Models.DatasetFile Instance => Lazy.Value;

    public static Services.DailyPuzzleGenerator CreateGenerator() => new(Instance);

    private static string FindDataset()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "server", "Data", "entity-data.json")))
            dir = dir.Parent;
        if (dir is null)
            throw new FileNotFoundException("Could not locate server/Data/entity-data.json from test base directory.");
        return Path.Combine(dir.FullName, "server", "Data", "entity-data.json");
    }
}

/// <summary>Shared WebApplicationFactory wired to the server project (real dataset, real pipeline).</summary>
public sealed class SoulspireTestFactory : WebApplicationFactory<Program>
{
}
