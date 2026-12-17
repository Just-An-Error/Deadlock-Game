namespace Soulspire.Server.Models;

// API DTOs — shapes are binding per docs/api-contract.md. Serialized camelCase via System.Text.Json.

public sealed class TierInfo
{
    public int Tier { get; init; }
    public string Name { get; init; } = string.Empty;
    public int Meters { get; init; }
}

public sealed class DailyQuestionDto
{
    public int Index { get; init; }
    public string Prompt { get; init; } = string.Empty;
    public string PromptIt { get; init; } = string.Empty;
    public string TemplateId { get; init; } = string.Empty;
    public int AnswerCount { get; init; }
}

public sealed class DailyResponse
{
    public string Date { get; init; } = string.Empty;
    public int DayNumber { get; init; }
    public int SummitMeters { get; init; }
    public List<TierInfo> Tiers { get; init; } = [];
    public List<DailyQuestionDto> Questions { get; init; } = [];
}

public sealed class GuessRequest
{
    public string Date { get; set; } = string.Empty;
    public int Index { get; set; }
    public string? Guess { get; set; }
}

public sealed class SuggestionDto
{
    public string Name { get; init; } = string.Empty;
}

public sealed class EntityGuessDto
{
    public string Id { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public int Tier { get; init; }
}

public sealed class GuessResponse
{
    public bool Correct { get; init; }
    public EntityGuessDto? Entity { get; init; }
    public int Meters { get; init; }
    public SuggestionDto? Suggestion { get; init; }
}

public sealed class AnswerDto
{
    public string Id { get; init; } = string.Empty;
    public string Name { get; init; } = string.Empty;
    public int Tier { get; init; }
    public int Meters { get; init; }
    public string Blurb { get; init; } = string.Empty;
    public string BlurbIt { get; init; } = string.Empty;
}

public sealed class AnswerQuestionDto
{
    public int Index { get; init; }
    public string Prompt { get; init; } = string.Empty;
    public string PromptIt { get; init; } = string.Empty;
    public List<AnswerDto> Answers { get; init; } = [];
}

public sealed class AnswersResponse
{
    public string Date { get; init; } = string.Empty;
    public List<AnswerQuestionDto> Questions { get; init; } = [];
}

public sealed class StatEntry
{
    public int Index { get; set; }
    public string? EntityId { get; set; }
    public int Tier { get; set; }
}

public sealed class StatsCompleteRequest
{
    public string Date { get; set; } = string.Empty;
    public int Altitude { get; set; }
    public List<StatEntry>? Entries { get; set; }
}

public sealed class ErrorResponse
{
    public string Error { get; init; } = string.Empty;
}
