using Soulspire.Server.Services;

namespace Soulspire.Server.Tests;

public class DailyPuzzleGeneratorTests
{
    [Fact]
    public void Same_date_generated_twice_is_identical()
    {
        var generator = TestDataset.CreateGenerator();
        var a = generator.Generate(new DateOnly(2026, 12, 17));
        var b = generator.Generate(new DateOnly(2026, 12, 17));
        Assert.Equal(a.Questions.Select(q => q.TemplateId), b.Questions.Select(q => q.TemplateId));
        Assert.Equal(a.Questions.Select(q => q.AnswerCount), b.Questions.Select(q => q.AnswerCount));
    }

    [Fact]
    public void Always_seven_questions()
    {
        var generator = TestDataset.CreateGenerator();
        for (var i = 0; i < 40; i++)
        {
            var date = new DateOnly(2026, 1, 1).AddDays(i);
            var puzzle = generator.Generate(date);
            Assert.True(puzzle.Questions.Count == 7,
                $"{date:yyyy-MM-dd} produced {puzzle.Questions.Count} questions");
        }
    }

    [Fact]
    public void Consecutive_dates_vary_in_selection()
    {
        var generator = TestDataset.CreateGenerator();
        var signaturePerDay = new List<string>();
        for (var i = 0; i < 30; i++)
        {
            var date = new DateOnly(2026, 1, 1).AddDays(i);
            var puzzle = generator.Generate(date);
            signaturePerDay.Add(string.Join(",", puzzle.Questions.Select(q => q.TemplateId)));
        }
        var distinct = signaturePerDay.Distinct().Count();
        // With a shuffled 14-template list, identical lineups across 30 days are statistically
        // impossible; require at least several distinct lineups to prove real variation.
        Assert.True(distinct >= 10, $"Expected many distinct lineups over 30 days, got {distinct}");
    }

    [Fact]
    public void Question_indices_are_sequential_from_zero()
    {
        var generator = TestDataset.CreateGenerator();
        var puzzle = generator.Generate(new DateOnly(2026, 6, 15));
        Assert.Equal([0, 1, 2, 3, 4, 5, 6], puzzle.Questions.Select(q => q.Index));
    }

    [Fact]
    public void No_duplicate_templates_within_a_day()
    {
        var generator = TestDataset.CreateGenerator();
        for (var i = 0; i < 40; i++)
        {
            var date = new DateOnly(2026, 1, 1).AddDays(i);
            var puzzle = generator.Generate(date);
            Assert.Equal(puzzle.Questions.Count, puzzle.Questions.Select(q => q.TemplateId).Distinct().Count());
        }
    }

    [Fact]
    public void Day_number_is_days_since_2026_01_01_utc()
    {
        Assert.Equal(0, DailyPuzzleGenerator.DayNumberFor(new DateOnly(2026, 1, 1)));
        Assert.Equal(1, DailyPuzzleGenerator.DayNumberFor(new DateOnly(2026, 1, 2)));
        Assert.Equal(350, DailyPuzzleGenerator.DayNumberFor(new DateOnly(2026, 12, 17)));
    }

    [Fact]
    public void Seeded_shuffle_is_deterministic_across_instances()
    {
        var a = DailyPuzzleGenerator.ShuffleTemplates(new DateOnly(2026, 3, 3));
        var b = DailyPuzzleGenerator.ShuffleTemplates(new DateOnly(2026, 3, 3));
        Assert.Equal(a.Select(t => t.Id), b.Select(t => t.Id));

        var c = DailyPuzzleGenerator.ShuffleTemplates(new DateOnly(2026, 3, 4));
        Assert.NotEqual(a.Select(t => t.Id), c.Select(t => t.Id));
    }

    [Fact]
    public void Question_pools_have_one_top_and_one_bottom_tier()
    {
        var generator = TestDataset.CreateGenerator();
        for (var i = 0; i < 60; i++)
        {
            var date = new DateOnly(2026, 1, 1).AddDays(i);
            var puzzle = generator.Generate(date);
            foreach (var question in puzzle.Questions)
            {
                var template = QuestionTemplate.All.First(t => t.Id == question.TemplateId);
                var scored = generator.ComputeScoredPool(date, template);
                Assert.Equal(question.AnswerCount, scored.Count);
                Assert.Equal(1, scored.Count(a => a.Tier == DailyPuzzleGenerator.TopTier));
                Assert.Equal(1, scored.Count(a => a.Tier == DailyPuzzleGenerator.BottomTier));
                Assert.Equal(
                    Enumerable.Range(1, 7),
                    scored.Select(a => a.Tier).Distinct().OrderBy(t => t));
            }
        }
    }

    [Fact]
    public void Scored_pool_is_deterministic_for_a_date_and_template()
    {
        var generator = TestDataset.CreateGenerator();
        var date = new DateOnly(2026, 12, 18);
        var template = QuestionTemplate.All.First(t => t.Id == "hero-any");
        var a = generator.ComputeScoredPool(date, template);
        var b = generator.ComputeScoredPool(date, template);
        Assert.Equal(a.Select(x => (x.Entity.Id, x.Tier)), b.Select(x => (x.Entity.Id, x.Tier)));

        var nextDay = generator.ComputeScoredPool(date.AddDays(1), template);
        Assert.Equal(a.Count, nextDay.Count);
        Assert.Equal(1, nextDay.Count(x => x.Tier == DailyPuzzleGenerator.TopTier));
        Assert.Equal(1, nextDay.Count(x => x.Tier == DailyPuzzleGenerator.BottomTier));
    }

    [Fact]
    public void TryParseDate_accepts_only_iso_dates()
    {
        Assert.True(DailyPuzzleGenerator.TryParseDate("2026-12-17", out var ok));
        Assert.Equal(new DateOnly(2026, 12, 17), ok);

        Assert.False(DailyPuzzleGenerator.TryParseDate("17/12/2026", out _));
        Assert.False(DailyPuzzleGenerator.TryParseDate("2026-13-01", out _));
        Assert.False(DailyPuzzleGenerator.TryParseDate("", out _));
    }
}
