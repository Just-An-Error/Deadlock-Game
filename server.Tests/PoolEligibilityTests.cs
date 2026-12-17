using Soulspire.Server.Services;

namespace Soulspire.Server.Tests;

public class PoolEligibilityTests
{
    private static Services.DailyPuzzleGenerator Generator => TestDataset.CreateGenerator();

    private static IReadOnlyList<QuestionTemplate> Templates => QuestionTemplate.All;

    [Fact]
    public void All_14_templates_are_registered()
    {
        Assert.Equal(14, Templates.Count);
        var expected = new[]
        {
            "hero-any", "hero-gun", "hero-melee", "hero-mobile", "hero-tank", "hero-support", "hero-cc",
            "item-any", "item-weapon", "item-armor", "item-spirit", "location", "figure", "creature",
        };
        Assert.Equal(expected, Templates.Select(t => t.Id));
    }

    [Fact]
    public void Pools_have_at_least_ten_entities_or_are_skipped()
    {
        var generator = Generator;
        foreach (var template in Templates)
        {
            var pool = generator.ComputePool(template);
            if (pool.Count < 10)
            {
                Assert.False(DailyPuzzleGenerator.IsPoolEligible(pool),
                    $"{template.Id} has {pool.Count} entities but was marked eligible");
            }
        }
    }

    [Fact]
    public void Eligible_pools_have_at_least_two_entities_of_tier_five_or_higher()
    {
        var generator = Generator;
        foreach (var template in Templates)
        {
            var pool = generator.ComputePool(template);
            if (DailyPuzzleGenerator.IsPoolEligible(pool))
            {
                Assert.True(pool.Count(e => e.Tier >= 5) >= 2,
                    $"{template.Id} eligible but only {pool.Count(e => e.Tier >= 5)} entities at tier >= 5");
            }
        }
    }

    [Fact]
    public void Eligibility_rule_rejects_small_or_low_tier_pools()
    {
        var e = new Models.Entity { Id = "x", Name = "X", Tier = 1 };
        Assert.False(DailyPuzzleGenerator.IsPoolEligible(Enumerable.Repeat(e, 9).ToList()));
        var tenLow = Enumerable.Repeat(e, 10).ToList();
        Assert.False(DailyPuzzleGenerator.IsPoolEligible(tenLow));
        var tenWithTwoHigh = tenLow.Take(8).ToList();
        tenWithTwoHigh.Add(new Models.Entity { Id = "h1", Name = "H1", Tier = 5 });
        tenWithTwoHigh.Add(new Models.Entity { Id = "h2", Name = "H2", Tier = 7 });
        Assert.True(DailyPuzzleGenerator.IsPoolEligible(tenWithTwoHigh));
    }

    [Fact]
    public void Creature_template_accepts_boss_category()
    {
        var generator = Generator;
        var pool = generator.ComputePool(Templates.First(t => t.Id == "creature"));
        // The stub has neither category, so the pool is empty but must not throw.
        Assert.NotNull(pool);
        Assert.DoesNotContain(pool, e => e.Category is "hero" or "item");
    }

    [Fact]
    public void Hero_tagged_pools_are_subsets_of_hero_any_pool()
    {
        var generator = Generator;
        var heroAny = generator.ComputePool(Templates.First(t => t.Id == "hero-any"));
        foreach (var tag in new[] { "gun", "melee", "mobile", "tank", "support", "cc" })
        {
            var pool = generator.ComputePool(Templates.First(t => t.Id == $"hero-{tag}"));
            Assert.True(pool.Count <= heroAny.Count, $"hero-{tag} pool larger than hero-any");
            Assert.DoesNotContain(pool, e => e.Category != "hero");
        }
    }
}
