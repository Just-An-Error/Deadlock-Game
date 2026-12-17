namespace Soulspire.Server.Services;

/// <summary>Fixed tier → meters table from docs/PROJECT.md (do not change without all consumers).</summary>
public static class TierTable
{
    public const int SummitMeters = 2800;

    public static readonly IReadOnlyList<(int Tier, string Name, int Meters)> Entries =
    [
        (1, "Urchin", 100),
        (2, "Sinner", 200),
        (3, "Trooper", 350),
        (4, "Guardian", 500),
        (5, "Walker", 700),
        (6, "MidBoss", 900),
        (7, "Patron", 1200),
    ];

    public static int MetersFor(int tier) =>
        Entries.FirstOrDefault(e => e.Tier == tier).Meters;
}
