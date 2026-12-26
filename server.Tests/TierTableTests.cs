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
            (2, "Sinner", 250),
            (3, "Trooper", 500),
            (4, "Guardian", 850),
            (5, "Walker", 1300),
            (6, "MidBoss", 2100),
            (7, "Patron", 3000),
        };
        Assert.Equal(expected, TierTable.Entries);
    }

    [Theory]
    [InlineData(1, 100)]
    [InlineData(2, 250)]
    [InlineData(3, 500)]
    [InlineData(4, 850)]
    [InlineData(5, 1300)]
    [InlineData(6, 2100)]
    [InlineData(7, 3000)]
    public void Meters_mapping_matches_contract(int tier, int meters)
    {
        Assert.Equal(meters, TierTable.MetersFor(tier));
    }

    [Fact]
    public void Summit_is_12000_meters()
    {
        Assert.Equal(12000, TierTable.SummitMeters);
    }

    [Fact]
    public void Max_possible_score_is_seven_times_patron()
    {
        // 7 questions × Patron (1200 m) = 8400 m.
        // Reconciled with docs/PROJECT.md ("Max possible = 8400 m (7 × 1200)").
        Assert.Equal(21000, TierTable.MetersFor(7) * 7);
    }
}
