using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Soulspire.Server.Models;

namespace Soulspire.Server.Tests;

/// <summary>End-to-end tests over the real pipeline (routing, JSON casing, matcher, stats).</summary>
public class ApiIntegrationTests : IClassFixture<SoulspireTestFactory>
{
    private readonly SoulspireTestFactory _factory;
    private readonly JsonSerializerOptions _json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        NumberHandling = JsonNumberHandling.AllowReadingFromString,
    };

    public ApiIntegrationTests(SoulspireTestFactory factory) => _factory = factory;

    private HttpClient Client() => _factory.CreateClient();

    [Fact]
    public async Task Daily_returns_seven_questions_with_contract_shape()
    {
        var client = Client();
        var response = await client.GetAsync("/api/daily?date=2026-12-17");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<DailyResponse>(_json);
        Assert.NotNull(body);
        Assert.Equal("2026-12-17", body.Date);
        Assert.Equal(350, body.DayNumber);
        Assert.Equal(5000, body.SummitMeters);
        Assert.Equal(7, body.Tiers.Count);
        Assert.Equal(7, body.Questions.Count);
        Assert.All(body.Questions, q =>
        {
            Assert.False(string.IsNullOrWhiteSpace(q.Prompt));
            Assert.False(string.IsNullOrWhiteSpace(q.PromptIt));
            Assert.False(string.IsNullOrWhiteSpace(q.TemplateId));
            Assert.True(q.AnswerCount > 0);
        });
        Assert.Equal([0, 1, 2, 3, 4, 5, 6], body.Questions.Select(q => q.Index));

        // camelCase on the wire: spot-check a serialized property name.
        var raw = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"dayNumber\"", raw);
        Assert.Contains("\"promptIt\"", raw);
        Assert.Contains("\"answerCount\"", raw);
    }

    [Fact]
    public async Task Daily_is_deterministic_for_same_date()
    {
        var client = Client();
        var a = await client.GetFromJsonAsync<DailyResponse>("/api/daily?date=2026-12-17", _json);
        var b = await client.GetFromJsonAsync<DailyResponse>("/api/daily?date=2026-12-17", _json);
        Assert.Equal(a!.Questions.Select(q => q.TemplateId), b!.Questions.Select(q => q.TemplateId));
    }

    [Fact]
    public async Task Daily_without_date_defaults_to_today_utc()
    {
        var client = Client();
        var response = await client.GetAsync("/api/daily");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<DailyResponse>(_json);
        var expected = DateTime.UtcNow.ToString("yyyy-MM-dd");
        Assert.Equal(expected, body!.Date);
        Assert.Equal(Soulspire.Server.Services.DailyPuzzleGenerator.DayNumberFor(DateOnly.Parse(expected)), body.DayNumber);
    }

    [Fact]
    public async Task Daily_with_malformed_date_returns_400()
    {
        var client = Client();
        var response = await client.GetAsync("/api/daily?date=not-a-date");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        Assert.Contains("error", raw);
    }

    [Fact]
    public async Task Guess_valid_answer_is_correct_with_entity_and_meters()
    {
        var client = Client();
        // Pick a question whose pool actually contains Abrams (pools are hidden by design,
        // so discover the right index from the open answers endpoint for the same date).
        var answers = await client.GetFromJsonAsync<AnswersResponse>("/api/daily/2026-12-17/answers", _json);
        Assert.NotNull(answers);
        var heroQuestion = answers!.Questions
            .First(q => q.Answers.Any(a => a.Id == "hero-abrams"));
        var expected = heroQuestion.Answers.First(a => a.Id == "hero-abrams");

        var response = await client.PostAsJsonAsync("/api/guess", new GuessRequest
        {
            Date = "2026-12-17",
            Index = heroQuestion.Index,
            Guess = "ABRAMS ",
        }, _json);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<GuessResponse>(_json);
        Assert.NotNull(body);
        Assert.True(body.Correct);
        Assert.NotNull(body.Entity);
        Assert.Equal("hero-abrams", body.Entity.Id);
        Assert.Equal("Abrams", body.Entity.Name);
        Assert.Equal(expected.Tier, body.Entity.Tier);
        Assert.Equal(expected.Meters, body.Meters);
        Assert.Null(body.Suggestion);
    }

    [Fact]
    public async Task Guess_garbage_is_wrong_with_no_suggestion()
    {
        var client = Client();
        var response = await client.PostAsJsonAsync("/api/guess", new GuessRequest
        {
            Date = "2026-12-17",
            Index = 0,
            Guess = "qwertyuiopasdfgh",
        }, _json);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<GuessResponse>(_json);
        Assert.NotNull(body);
        Assert.False(body.Correct);
        Assert.Null(body.Entity);
        Assert.Null(body.Suggestion);
    }

    [Fact]
    public async Task Guess_malformed_body_returns_400()
    {
        var client = Client();
        var response = await client.PostAsync("/api/guess", new StringContent("""{ "date": "" }""", System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        Assert.Contains("error", raw);
    }

    [Fact]
    public async Task Answers_endpoint_is_sorted_and_shaped()
    {
        var client = Client();
        var response = await client.GetAsync("/api/daily/2026-12-17/answers");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<AnswersResponse>(_json);
        Assert.NotNull(body);
        Assert.Equal("2026-12-17", body.Date);
        Assert.Equal(7, body.Questions.Count);
        foreach (var question in body.Questions)
        {
            Assert.Equal(question.Index, body.Questions[question.Index].Index);
            Assert.False(string.IsNullOrWhiteSpace(question.Prompt));
            Assert.NotEmpty(question.Answers);
            var tiers = question.Answers.Select(a => a.Tier).ToList();
            Assert.Equal(tiers.OrderBy(t => t), tiers);
            foreach (var group in tiers.GroupBy(t => t))
            {
                var names = question.Answers.Where(a => a.Tier == group.Key).Select(a => a.Name).ToList();
                Assert.Equal(names.OrderBy(n => n, StringComparer.Ordinal), names);
            }
            Assert.All(question.Answers, a =>
            {
                Assert.False(string.IsNullOrWhiteSpace(a.Id));
                Assert.False(string.IsNullOrWhiteSpace(a.Blurb));
                Assert.False(string.IsNullOrWhiteSpace(a.BlurbIt));
                Assert.Equal(Soulspire.Server.Services.TierTable.MetersFor(a.Tier), a.Meters);
            });

            // One jackpot and one safe answer per question; every tier is represented.
            Assert.Equal(1, question.Answers.Count(a => a.Tier == 7));
            Assert.Equal(1, question.Answers.Count(a => a.Tier == 1));
            Assert.Equal(3000, question.Answers.Single(a => a.Tier == 7).Meters);
            Assert.Equal(100, question.Answers.Single(a => a.Tier == 1).Meters);
            Assert.Equal(
                Enumerable.Range(1, 7),
                question.Answers.Select(a => a.Tier).Distinct().OrderBy(t => t));
        }

        var raw = await response.Content.ReadAsStringAsync();
        Assert.Contains("\"blurbIt\"", raw);
    }

    [Fact]
    public async Task Answers_for_malformed_date_returns_400()
    {
        var client = Client();
        var response = await client.GetAsync("/api/daily/2026-13-99/answers");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Stats_complete_returns_204()
    {
        var client = Client();
        var response = await client.PostAsJsonAsync("/api/stats/complete", new StatsCompleteRequest
        {
            Date = "2026-12-17",
            Altitude = 2650,
            Entries = [new StatEntry { Index = 0, EntityId = "hero-abrams", Tier = 1 }],
        }, _json);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Stats_complete_with_malformed_body_returns_400()
    {
        var client = Client();
        var response = await client.PostAsync("/api/stats/complete", new StringContent("not json", System.Text.Encoding.UTF8, "application/json"));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_route_returns_404()
    {
        var client = Client();
        var response = await client.GetAsync("/api/definitely-not-a-route");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Cors_allows_configured_origin_and_rejects_unknown()
    {
        var client = Client();

        var allowed = new HttpRequestMessage(HttpMethod.Options, "/api/daily");
        allowed.Headers.Add("Origin", "http://localhost:4200");
        allowed.Headers.Add("Access-Control-Request-Method", "GET");
        var ok = await client.SendAsync(allowed);
        Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);
        Assert.True(ok.Headers.TryGetValues("Access-Control-Allow-Origin", out var allowOrigin));
        Assert.Contains("http://localhost:4200", allowOrigin!);

        var blocked = new HttpRequestMessage(HttpMethod.Options, "/api/daily");
        blocked.Headers.Add("Origin", "https://evil.example.com");
        blocked.Headers.Add("Access-Control-Request-Method", "GET");
        var denied = await client.SendAsync(blocked);
        Assert.False(denied.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Guess_rate_limiter_returns_429_after_40_requests()
    {
        // Use an isolated factory so this test cannot exhaust the shared fixture's rate-limit bucket.
        using var isolated = new SoulspireTestFactory();
        var client = isolated.CreateClient();
        HttpStatusCode last = HttpStatusCode.OK;
        for (var i = 0; i < 45; i++)
        {
            var response = await client.PostAsJsonAsync("/api/guess", new GuessRequest
            {
                Date = "2026-12-17",
                Index = 0,
                Guess = "zzzzzzzzzz",
            }, _json);
            last = response.StatusCode;
            if (last == HttpStatusCode.TooManyRequests)
                break;
        }
        Assert.Equal(HttpStatusCode.TooManyRequests, last);
    }
}
