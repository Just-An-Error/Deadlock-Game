namespace Soulspire.Server.Models;

/// <summary>Root shape of server/Data/entity-data.json (owned by the data agent).</summary>
public sealed class DatasetFile
{
    public string Version { get; set; } = string.Empty;
    public List<Entity> Entities { get; set; } = [];
}

/// <summary>One dataset entry. Tiers/tags come from the closed vocabulary in docs/PROJECT.md.</summary>
public sealed class Entity
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = [];
    public List<string> Aliases { get; set; } = [];
    public int Tier { get; set; }
    public string Blurb { get; set; } = string.Empty;
    public string BlurbIt { get; set; } = string.Empty;
}
