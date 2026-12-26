namespace Soulspire.Server.Services;

/// <summary>Fixed tier → meters table from docs/PROJECT.md (do not change without all consumers).</summary>
public static class TierTable
{
    public const int SummitMeters = 12000;

    public static readonly IReadOnlyList<(int Tier, string Name, int Meters)> Entries =
    [
        (1, "Urchin", 100),
        (2, "Sinner", 250),
        (3, "Trooper", 500),
        (4, "Guardian", 850),
        (5, "Walker", 1300),
        (6, "MidBoss", 2100),
        (7, "Patron", 3000),
    ];

    public static int MetersFor(int tier) =>
        Entries.FirstOrDefault(e => e.Tier == tier).Meters;
}
