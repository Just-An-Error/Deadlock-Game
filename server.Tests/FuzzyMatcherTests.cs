using Soulspire.Server.Services;

namespace Soulspire.Server.Tests;

public class FuzzyMatcherTests
{
    private static (string Key, string DisplayName)[] Keys(params string[] names) =>
        names.Select(n => (Key: n, DisplayName: n)).ToArray();

    // ---- normalization ----

    [Theory]
    [InlineData("  ABRAMS  ", "abrams")]
    [InlineData("The   ABRAMS", "abrams")]
    [InlineData("an Ivy", "ivy")]
    [InlineData("A  Hero!", "hero")]
    [InlineData("Héllo,  World!!", "hello world")]
    [InlineData("Mo & Krill", "mo krill")]
    [InlineData("Mo and Krill", "mo krill")]
    [InlineData("MO-AND-KRILL", "mo krill")]
    [InlineData("café", "cafe")]
    [InlineData("...", "")]
    public void Normalize_handles_case_diacritics_punctuation_articles_and_ampersand(string input, string expected)
    {
        Assert.Equal(expected, FuzzyMatcher.Normalize(input));
    }

    // ---- exact matching ----

    [Theory]
    [InlineData("ABRAMS")]
    [InlineData("  abrams ")]
    [InlineData("Abrams!")]
    [InlineData("the Abrams")]
    public void Exact_match_is_case_punctuation_and_article_insensitive(string guess)
    {
        var result = FuzzyMatcher.Match(guess, Keys("Abrams", "Ivy"));
        Assert.True(result.Correct);
        Assert.False(result.HasSuggestion);
    }

    [Fact]
    public void Alias_match_is_accepted()
    {
        var keys = new[] { (Key: "mo", DisplayName: "Mo & Krill"), (Key: "mo & krill", DisplayName: "Mo & Krill"), (Key: "mo and krill", DisplayName: "Mo & Krill") };
        Assert.True(FuzzyMatcher.Match("MO", keys).Correct);
        Assert.True(FuzzyMatcher.Match("mo & krill", keys).Correct);
        Assert.True(FuzzyMatcher.Match("Mo AND Krill", keys).Correct);
    }

    [Fact]
    public void Empty_guess_is_not_correct()
    {
        Assert.False(FuzzyMatcher.Match("   ", Keys("Abrams")).Correct);
    }

    // ---- suggestions ----

    [Fact]
    public void Close_typo_gets_a_suggestion()
    {
        var result = FuzzyMatcher.Match("abram", Keys("Abrams", "Ivy"));
        Assert.False(result.Correct);
        Assert.True(result.HasSuggestion);
        Assert.Equal("Abrams", result.SuggestionName);
    }

    [Fact]
    public void Longer_word_gets_distance_two_window()
    {
        // len("bebop") == 5 → threshold 1; len("infernos") == 8 → threshold 2.
        var result = FuzzyMatcher.Match("inferno", Keys("Infernus"));
        Assert.True(result.HasSuggestion);
        Assert.Equal("Infernus", result.SuggestionName);
    }

    [Fact]
    public void Far_guess_gets_no_suggestion()
    {
        var result = FuzzyMatcher.Match("zzzzzzzzzz", Keys("Abrams", "Ivy", "Infernus"));
        Assert.False(result.Correct);
        Assert.False(result.HasSuggestion);
    }

    [Fact]
    public void Never_suggests_the_guess_itself()
    {
        // "abramss" is distance 1 from "abrams" — but the suggestion must not echo the guess.
        var result = FuzzyMatcher.Match("abramss", Keys("Abrams"));
        Assert.False(result.Correct);
        if (result.HasSuggestion)
            Assert.NotEqual(FuzzyMatcher.Normalize("abramss"), FuzzyMatcher.Normalize(result.SuggestionName));
    }

    [Fact]
    public void Tie_break_is_alphabetical()
    {
        // "ivor" is distance 1 from both "Ivy" and "Ivo"; alphabetically "Ivo" < "Ivy".
        var result = FuzzyMatcher.Match("ivor", Keys("Ivy", "Ivo"));
        Assert.True(result.HasSuggestion);
        Assert.Equal("Ivo", result.SuggestionName);
    }

    [Fact]
    public void Best_distance_wins()
    {
        // "abraams" (7 chars → threshold 2) is distance 1 from "Abrams" and distance 3 from the longer decoy.
        var result = FuzzyMatcher.Match("abraams", Keys("Abramsols", "Abrams"));
        Assert.True(result.HasSuggestion);
        Assert.Equal("Abrams", result.SuggestionName);
    }

    [Fact]
    public void Short_word_only_gets_distance_one()
    {
        // len("ivy") == 3 → threshold 1: two edits away must not suggest.
        var result = FuzzyMatcher.Match("ixyz", Keys("Ivy"));
        Assert.False(result.Correct);
        Assert.False(result.HasSuggestion);
    }
}
