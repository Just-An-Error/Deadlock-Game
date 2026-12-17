using Soulspire.Server.Services;

namespace Soulspire.Server.Tests;

public class TierTableTests
{
    [Fact]
    public void Seven_tiers_with_exact_names_and_meters()
    {
        var expected = new (int Tier, string Name, int Meters)[]
        {
            (1, "Urchin", 100),
            (2, "Sinner", 200),
            (3, "Trooper", 350),
            (4, "Guardian", 500),
            (5, "Walker", 700),
            (6, "MidBoss", 900),
            (7, "Patron", 1200),
        };
        Assert.Equal(expected, TierTable.Entries);
    }

    [Theory]
    [InlineData(1, 100)]
    [InlineData(2, 200)]
    [InlineData(3, 350)]
    [InlineData(4, 500)]
    [InlineData(5, 700)]
    [InlineData(6, 900)]
    [InlineData(7, 1200)]
    public void Meters_mapping_matches_contract(int tier, int meters)
    {
        Assert.Equal(meters, TierTable.MetersFor(tier));
    }

    [Fact]
    public void Summit_is_2800_meters()
    {
        Assert.Equal(2800, TierTable.SummitMeters);
    }

    [Fact]
    public void Max_possible_score_is_seven_times_patron()
    {
        // 7 questions × Patron (1200 m) = 8400 m.
        // Reconciled with docs/PROJECT.md ("Max possible = 8400 m (7 × 1200)").
        Assert.Equal(8400, TierTable.MetersFor(7) * 7);
    }
}
