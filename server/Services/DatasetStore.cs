using System.Text.Json;
using Soulspire.Server.Models;

namespace Soulspire.Server.Services;

/// <summary>
/// Loads server/Data/entity-data.json (owned by the data agent). Cached once per process;
/// a dataset file must exist for /api/daily to serve anything.
/// </summary>
public sealed class DatasetStore
{
    private static readonly JsonSerializerOptions Options = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true,
    };

    private readonly ILogger<DatasetStore> _logger;
    private readonly DatasetFile? _dataset;

    public DatasetStore(ILogger<DatasetStore> logger, IHostEnvironment env)
    {
        _logger = logger;
        var path = Path.Combine(env.ContentRootPath, "Data", "entity-data.json");
        try
        {
            _dataset = JsonSerializer.Deserialize<DatasetFile>(File.ReadAllText(path), Options);
            if (_dataset is null || _dataset.Entities.Count == 0)
                _logger.LogError("Dataset at {Path} is empty or invalid", path);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to load dataset at {Path}", path);
        }
    }

    public bool HasData => _dataset is { Entities.Count: > 0 };

    public DatasetFile? Dataset => _dataset;
}
