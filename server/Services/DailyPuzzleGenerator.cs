using System.Collections.Concurrent;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Soulspire.Server.Models;

namespace Soulspire.Server.Services;

/// <summary>One generated question for a day (internal + exposed shape for tests).</summary>
public sealed record GeneratedQuestion(
    int Index,
    string TemplateId,
    string Prompt,
    string PromptIt,
    int AnswerCount);

/// <summary>Result of generating the daily puzzle for a date.</summary>
public sealed record DailyPuzzle(string Date, int DayNumber, IReadOnlyList<GeneratedQuestion> Questions);

/// <summary>One answer in a question's pool with the tier it is worth that day.</summary>
public sealed record ScoredAnswer(Entity Entity, int Tier);

/// <summary>
/// Deterministic daily puzzle generator.
/// Seed = SHA256("{date}|Soulspire"); shuffles the fixed 14-template list, keeps the first 7
/// whose pool is eligible (≥ 10 entities, ≥ 2 with tier ≥ 5). Same date → identical output.
/// </summary>
public sealed class DailyPuzzleGenerator
{
    public const int QuestionsPerDay = 7;
    public const int MinPoolSize = 10;
    public const int MinHighTierInPool = 2;
    public const int HighTierThreshold = 5;
    public const int BottomTier = 1;
    public const int TopTier = 7;
    private static readonly DateTime Epoch = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    private readonly DatasetFile _dataset;
    private readonly ConcurrentDictionary<DateOnly, DailyPuzzle> _puzzleCache = new();
    private readonly ConcurrentDictionary<(DateOnly Date, string TemplateId), IReadOnlyList<ScoredAnswer>> _scoredPoolCache = new();

    public DailyPuzzleGenerator(DatasetFile dataset) => _dataset = dataset;

    public static int DayNumberFor(DateOnly date) =>
        (int)(new DateOnly(date.Year, date.Month, date.Day).ToDateTime(new TimeOnly(0, 0)) - Epoch).TotalDays;

    /// <summary>Shuffled template order for a date (deterministic, from the seeded RNG).</summary>
    public static IReadOnlyList<QuestionTemplate> ShuffleTemplates(DateOnly date)
    {
        var rng = CreateRng(date);
        var list = QuestionTemplate.All.ToList();
        // Fisher–Yates using the seeded Random.
        for (var i = list.Count - 1; i > 0; i--)
        {
            var j = rng.Next(i + 1);
            (list[i], list[j]) = (list[j], list[i]);
        }
        return list;
    }

    /// <summary>Pool of entities a template would accept on the current dataset.</summary>
    public List<Entity> ComputePool(QuestionTemplate template)
    {
        IEnumerable<Entity> q = _dataset.Entities
            .Where(e => string.Equals(e.Category, template.Category, StringComparison.OrdinalIgnoreCase));

        // creature template accepts creature OR boss categories.
        if (string.Equals(template.Category, "creature", StringComparison.OrdinalIgnoreCase))
            q = _dataset.Entities.Where(e =>
                string.Equals(e.Category, "creature", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(e.Category, "boss", StringComparison.OrdinalIgnoreCase));

        if (template.Tag is not null)
            q = q.Where(e => e.Tags.Contains(template.Tag, StringComparer.OrdinalIgnoreCase));

        return q.ToList();
    }

    /// <summary>Eligibility rule from PROJECT.md: pool ≥ 10 entities, ≥ 2 of tier ≥ 5.</summary>
    public static bool IsPoolEligible(IReadOnlyList<Entity> pool) =>
        pool.Count >= MinPoolSize &&
        pool.Count(e => e.Tier >= HighTierThreshold) >= MinHighTierInPool;

    /// <summary>
    /// Assign the tiers a question's pool is actually worth that day.
    /// Exactly one answer is top tier (3000 m) and exactly one is bottom tier (100 m);
    /// the rest are spread across tiers 2–6. Dataset tiers define the obscurity order,
    /// and a date-seeded shuffle inside equal-tier groups rotates the single jackpot
    /// between days while keeping the result deterministic for a given date.
    /// </summary>
    public IReadOnlyList<ScoredAnswer> ComputeScoredPool(DateOnly date, QuestionTemplate template) =>
        _scoredPoolCache.GetOrAdd((date, template.Id), _ =>
        {
            var pool = ComputePool(template);
            var n = pool.Count;
            if (n == 0) return [];
            if (n == 1) return [new ScoredAnswer(pool[0], 4)];
            if (n == 2)
                return
                [
                    new ScoredAnswer(pool[0], BottomTier),
                    new ScoredAnswer(pool[1], TopTier),
                ];

            var ordered = OrderByObscurity(pool, date, template.Id);
            var tiers = BuildTierDistribution(n);
            return ordered.Select((entity, i) => new ScoredAnswer(entity, tiers[i])).ToList();
        });

    /// <summary>Assigned tier for one matched entity in a specific day's question.</summary>
    public int TierFor(DateOnly date, QuestionTemplate template, Entity entity) =>
        ComputeScoredPool(date, template).FirstOrDefault(a => a.Entity.Id == entity.Id)?.Tier
        ?? entity.Tier;

    /// <summary>Dataset obscurity order (ascending), ties shuffled with a date+template seed.</summary>
    private static List<Entity> OrderByObscurity(List<Entity> pool, DateOnly date, string templateId)
    {
        var rng = CreateTierRng(date, templateId);
        return pool
            .GroupBy(e => e.Tier)
            .OrderBy(g => g.Key)
            .SelectMany(g => Shuffle(g.ToList(), rng))
            .ToList();
    }

    private static List<Entity> Shuffle(List<Entity> list, Random rng)
    {
        for (var i = list.Count - 1; i > 0; i--)
        {
            var j = rng.Next(i + 1);
            (list[i], list[j]) = (list[j], list[i]);
        }
        return list;
    }

    /// <summary>
    /// Tier slots for n answers: one bottom, one top, and n-2 spread across 2–6.
    /// One slot per middle tier is seeded first, then extras are dealt high-to-low.
    /// </summary>
    private static int[] BuildTierDistribution(int n)
    {
        var tiers = new int[n];
        tiers[0] = BottomTier;
        tiers[n - 1] = TopTier;

        var remaining = n - 2;
        var counts = new int[5];
        for (var i = 0; i < counts.Length && remaining > 0; i++)
        {
            counts[i] = 1;
            remaining--;
        }
        var cursor = counts.Length - 1;
        while (remaining > 0)
        {
            counts[cursor]++;
            remaining--;
            cursor = cursor == 0 ? counts.Length - 1 : cursor - 1;
        }

        var index = 1;
        for (var i = 0; i < counts.Length; i++)
            for (var k = 0; k < counts[i]; k++)
                tiers[index++] = i + 2;
        return tiers;
    }

    private static Random CreateTierRng(DateOnly date, string templateId)
    {
        var seedBytes = SHA256.HashData(
            Encoding.UTF8.GetBytes($"{date:yyyy-MM-dd}|{templateId}|tiers|Soulspire"));
        return new Random(BitConverter.ToInt32(seedBytes, 0));
    }

    public DailyPuzzle Generate(DateOnly date) =>
        _puzzleCache.GetOrAdd(date, d =>
        {
            var templates = ShuffleTemplates(d);
            var questions = new List<GeneratedQuestion>(QuestionsPerDay);
            foreach (var template in templates)
            {
                if (questions.Count == QuestionsPerDay)
                    break;
                var pool = ComputePool(template);
                if (!IsPoolEligible(pool))
                    continue;
                questions.Add(new GeneratedQuestion(
                    questions.Count,
                    template.Id,
                    template.PromptEn,
                    template.PromptIt,
                    pool.Count));
            }

            return new DailyPuzzle(d.ToString("yyyy-MM-dd"), DayNumberFor(d), questions);
        });

    /// <summary>Random seeded from SHA256("{date}|Soulspire").</summary>
    private static Random CreateRng(DateOnly date)
    {
        var seedBytes = SHA256.HashData(Encoding.UTF8.GetBytes($"{date:yyyy-MM-dd}|Soulspire"));
        return new Random(BitConverter.ToInt32(seedBytes, 0));
    }

    /// <summary>Parse a strict yyyy-MM-dd UTC date.</summary>
    public static bool TryParseDate(string? value, out DateOnly date) =>
        DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date);
}
