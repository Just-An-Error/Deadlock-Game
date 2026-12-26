using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.HttpOverrides;
using Soulspire.Server.Models;
using Soulspire.Server.Services;
var builder = WebApplication.CreateBuilder(args);

// ---------- Reverse proxy headers (so rate limiting uses client IP behind Render/Docker proxies) ----------
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

// ---------- JSON (camelCase, contract shapes) ----------
builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
    options.SerializerOptions.NumberHandling = JsonNumberHandling.AllowReadingFromString;
});

// ---------- CORS: allowlist from config ----------
const string ClientCorsPolicy = "client";
var allowedOrigins = builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
{
    options.AddPolicy(ClientCorsPolicy, policy =>
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader().AllowAnyMethod());
});

// ---------- Rate limiting: fixed windows per IP (global 120/min, /api/guess 40/min) ----------
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "anonymous",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            }));
    options.AddPolicy("guess-per-ip-fixed", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            "guess|" + (context.Connection.RemoteIpAddress?.ToString() ?? "anonymous"),
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 40,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
            }));
});

// ---------- App services ----------
builder.Services.AddSingleton<DatasetStore>();
builder.Services.AddSingleton<DailyPuzzleGenerator>(sp => new DailyPuzzleGenerator(
    sp.GetRequiredService<DatasetStore>().Dataset ?? new DatasetFile()));
builder.Services.AddSingleton<StatsStore>();

var app = builder.Build();

// ---------- Middleware pipeline ----------
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseForwardedHeaders();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseRateLimiter();
app.UseCors(ClientCorsPolicy);

// Static client build (wwwroot) when present; never at the cost of /api routes.
app.UseDefaultFiles();
app.UseStaticFiles();
if (File.Exists(Path.Combine(app.Environment.WebRootPath ?? Path.Combine(app.Environment.ContentRootPath, "wwwroot"), "index.html")))
{
    app.MapFallbackToFile("index.html");
}

// ---------- Endpoints ----------
var api = app.MapGroup("/api");

// GET /api/daily?date=yyyy-MM-dd
api.MapGet("/daily", (string? date, DailyPuzzleGenerator generator, DatasetStore store) =>
{
    if (!DailyPuzzleGenerator.TryParseDate(string.IsNullOrEmpty(date) ? TodayUtc() : date, out var day))
        return Results.Json(new ErrorResponse { Error = "Invalid date. Expected format: yyyy-MM-dd." }, statusCode: 400);

    if (!store.HasData)
        return Results.Json(new ErrorResponse { Error = "No dataset available." }, statusCode: 404);

    var puzzle = generator.Generate(day);
    var tiers = TierTable.Entries.Select(e => new TierInfo { Tier = e.Tier, Name = e.Name, Meters = e.Meters }).ToList();
    var response = new DailyResponse
    {
        Date = puzzle.Date,
        DayNumber = puzzle.DayNumber,
        SummitMeters = TierTable.SummitMeters,
        Tiers = tiers,
        Questions = [.. puzzle.Questions.Select(q => new DailyQuestionDto
        {
            Index = q.Index,
            Prompt = q.Prompt,
            PromptIt = q.PromptIt,
            TemplateId = q.TemplateId,
            AnswerCount = q.AnswerCount,
        })],
    };
    return Results.Json(response);
});

// POST /api/guess
api.MapPost("/guess", (GuessRequest? body, DailyPuzzleGenerator generator, DatasetStore store) =>
{
    if (body is null || string.IsNullOrWhiteSpace(body.Guess) || string.IsNullOrWhiteSpace(body.Date))
        return Results.Json(new ErrorResponse { Error = "Malformed body. Required: date, index, guess." }, statusCode: 400);

    if (body.Guess.Length > 100)
        return Results.Json(new ErrorResponse { Error = "Guess is too long. Maximum length is 100 characters." }, statusCode: 400);

    if (!DailyPuzzleGenerator.TryParseDate(body.Date, out var day))
        return Results.Json(new ErrorResponse { Error = "Invalid date. Expected format: yyyy-MM-dd." }, statusCode: 400);

    if (!store.HasData)
        return Results.Json(new ErrorResponse { Error = "No dataset available." }, statusCode: 404);

    if (body.Index < 0 || body.Index >= DailyPuzzleGenerator.QuestionsPerDay)
        return Results.Json(new ErrorResponse { Error = "Index must be between 0 and 6." }, statusCode: 400);

    var puzzle = generator.Generate(day);
    if (puzzle.Questions.Count <= body.Index)
        return Results.Json(new ErrorResponse { Error = "Question not found for this date." }, statusCode: 404);

    var question = puzzle.Questions[body.Index];
    var template = QuestionTemplate.All.First(t => t.Id == question.TemplateId);
    var scoredPool = generator.ComputeScoredPool(day, template);

    var normalizedGuess = FuzzyMatcher.Normalize(body.Guess);
    var exactLookup = new Dictionary<string, ScoredAnswer>(StringComparer.Ordinal);
    var acceptedKeys = new List<(string Key, string DisplayName)>(scoredPool.Count * 2);
    foreach (var scored in scoredPool)
    {
        foreach (var key in scored.Entity.Aliases.Prepend(scored.Entity.Name).Distinct(StringComparer.OrdinalIgnoreCase))
        {
            var norm = FuzzyMatcher.Normalize(key);
            if (norm.Length > 0)
                exactLookup.TryAdd(norm, scored);
            acceptedKeys.Add((key, scored.Entity.Name));
        }
    }

    if (normalizedGuess.Length > 0 && exactLookup.TryGetValue(normalizedGuess, out var match))
    {
        var meters = TierTable.MetersFor(match.Tier);
        return Results.Json(new GuessResponse
        {
            Correct = true,
            Entity = new EntityGuessDto { Id = match.Entity.Id, Name = match.Entity.Name, Tier = match.Tier },
            Meters = meters,
        });
    }

    var result = FuzzyMatcher.Match(body.Guess, acceptedKeys);
    if (result.HasSuggestion)
    {
        return Results.Json(new GuessResponse
        {
            Correct = false,
            Suggestion = new SuggestionDto { Name = result.SuggestionName },
        });
    }

    return Results.Json(new GuessResponse { Correct = false });
}).RequireRateLimiting("guess-per-ip-fixed");

// GET /api/daily/{date}/answers
api.MapGet("/daily/{date}/answers", (string date, DailyPuzzleGenerator generator, DatasetStore store) =>
{
    if (!DailyPuzzleGenerator.TryParseDate(date, out var day))
        return Results.Json(new ErrorResponse { Error = "Invalid date. Expected format: yyyy-MM-dd." }, statusCode: 400);

    if (!store.HasData)
        return Results.Json(new ErrorResponse { Error = "No dataset available." }, statusCode: 404);

    var puzzle = generator.Generate(day);
    if (puzzle.Questions.Count == 0)
        return Results.Json(new ErrorResponse { Error = "No questions generated for this date." }, statusCode: 404);

    var questions = puzzle.Questions.Select(q =>
    {
        var template = QuestionTemplate.All.First(t => t.Id == q.TemplateId);
        var answers = generator.ComputeScoredPool(day, template)
            .OrderBy(a => a.Tier)
            .ThenBy(a => a.Entity.Name, StringComparer.Ordinal)
            .Select(a => new AnswerDto
            {
                Id = a.Entity.Id,
                Name = a.Entity.Name,
                Tier = a.Tier,
                Meters = TierTable.MetersFor(a.Tier),
                Blurb = a.Entity.Blurb,
                BlurbIt = a.Entity.BlurbIt,
            })
            .ToList();
        return new AnswerQuestionDto { Index = q.Index, Prompt = q.Prompt, PromptIt = q.PromptIt, Answers = answers };
    }).ToList();

    return Results.Json(new AnswersResponse { Date = puzzle.Date, Questions = questions });
});

// POST /api/stats/complete → 204; append aggregates into SQLite, never fail gameplay.
api.MapPost("/stats/complete", (StatsCompleteRequest? body, StatsStore stats) =>
{
    if (body is null || string.IsNullOrWhiteSpace(body.Date))
        return Results.Json(new ErrorResponse { Error = "Malformed body. Required: date." }, statusCode: 400);

    if (!DailyPuzzleGenerator.TryParseDate(body.Date, out var day))
        return Results.Json(new ErrorResponse { Error = "Invalid date. Expected format: yyyy-MM-dd." }, statusCode: 400);

    if (body.Entries is { Count: > DailyPuzzleGenerator.QuestionsPerDay })
        return Results.Json(new ErrorResponse { Error = $"Too many entries. Maximum is {DailyPuzzleGenerator.QuestionsPerDay}." }, statusCode: 400);

    var entityIds = (body.Entries ?? [])
        .Select(e => e.EntityId?.Trim())
        .Where(id => !string.IsNullOrWhiteSpace(id) && id.Length <= 128)
        .Cast<string>();

    stats.RecordCompletion(day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), entityIds);
    return Results.NoContent();
});

// ---------- Helpers ----------
static string TodayUtc() => DateTime.UtcNow.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

app.Run();

// Expose the app class for WebApplicationFactory-based integration tests.
public partial class Program { }
