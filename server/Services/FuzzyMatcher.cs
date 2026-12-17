using System.Globalization;
using System.Text;

namespace Soulspire.Server.Services;

/// <summary>
/// Normalizes free-text guesses and matches them against entity names/aliases.
/// Contract: exact → correct; Levenshtein ≤ 1 (len ≤ 6) / ≤ 2 (len > 6) → suggestion;
/// else wrong. Suggestion is never the guess itself, ties broken alphabetically.
/// </summary>
public static class FuzzyMatcher
{
    /// <summary>Result of matching a guess against a set of accepted answer keys.</summary>
    public readonly record struct MatchResult(bool Correct, bool HasSuggestion, string SuggestionName);

    public static string Normalize(string input)
    {
        var sb = new StringBuilder(input.Length);
        foreach (var ch in input.Normalize(NormalizationForm.FormD))
        {
            // Strip diacritics by dropping combining marks from the decomposed form.
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark)
                continue;
            if (char.IsLetterOrDigit(ch))
                sb.Append(char.ToLowerInvariant(ch));
            else
                sb.Append(' '); // every other char (punctuation, &, symbols) becomes a separator
        }

        // Collapse internal whitespace and trim.
        var parts = sb.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries);

        // "&" and "and" mean the same thing in names like "Mo & Krill" / "Mo and Krill":
        // both normalize to a plain space (the "&" already became one via punctuation).
        parts = [.. parts.Where(p => p is not ("and" or "amp"))];

        // Drop leading articles: "a", "an", "the" (repeatedly, e.g. "the the").
        var start = 0;
        while (start < parts.Length && parts[start] is "a" or "an" or "the")
            start++;

        return string.Join(' ', parts.AsSpan(start));
    }

    /// <summary>
    /// Match <paramref name="guess"/> against accepted keys (normalized names/aliases).
    /// </summary>
    public static MatchResult Match(string guess, IEnumerable<(string Key, string DisplayName)> acceptedKeys)
    {
        var normalized = Normalize(guess);
        if (normalized.Length == 0)
            return new MatchResult(false, false, string.Empty);

        var maxDistance = normalized.Length <= 6 ? 1 : 2;

        string? best = null;
        var bestDistance = int.MaxValue;

        foreach (var (key, displayName) in acceptedKeys)
        {
            var keyNorm = Normalize(key);
            if (keyNorm.Length == 0)
                continue;

            if (keyNorm == normalized)
                return new MatchResult(true, false, string.Empty);

            var d = Levenshtein(normalized, keyNorm, maxDistance);
            if (d >= 0 && (d < bestDistance || (d == bestDistance && string.CompareOrdinal(displayName, best) < 0)))
            {
                bestDistance = d;
                best = displayName;
            }
        }

        // Never suggest the guess itself.
        if (best is not null && !string.Equals(Normalize(best), normalized, StringComparison.Ordinal))
            return new MatchResult(false, true, best);

        return new MatchResult(false, false, string.Empty);
    }

    /// <summary>Bounded Levenshtein distance; returns -1 when it exceeds <paramref name="maxDistance"/>.</summary>
    private static int Levenshtein(string a, string b, int maxDistance)
    {
        if (Math.Abs(a.Length - b.Length) > maxDistance)
            return -1;

        // Classic DP with early abort when the row minimum already exceeds the cap.
        var prev = new int[a.Length + 1];
        var curr = new int[a.Length + 1];
        for (var i = 0; i <= a.Length; i++)
            prev[i] = i;

        for (var j = 1; j <= b.Length; j++)
        {
            curr[0] = j;
            var rowMin = curr[0];
            for (var i = 1; i <= a.Length; i++)
            {
                var cost = a[i - 1] == b[j - 1] ? 0 : 1;
                var v = Math.Min(Math.Min(curr[i - 1] + 1, prev[i] + 1), prev[i - 1] + cost);
                curr[i] = v;
                if (v < rowMin)
                    rowMin = v;
            }

            if (rowMin > maxDistance)
                return -1;

            (prev, curr) = (curr, prev);
        }

        return prev[a.Length] <= maxDistance ? prev[a.Length] : -1;
    }
}
