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
    private static readonly DateTime Epoch = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    private readonly DatasetFile _dataset;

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

    public DailyPuzzle Generate(DateOnly date)
    {
        var templates = ShuffleTemplates(date);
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

        return new DailyPuzzle(date.ToString("yyyy-MM-dd"), DayNumberFor(date), questions);
    }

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
