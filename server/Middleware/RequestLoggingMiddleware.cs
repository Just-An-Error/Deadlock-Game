using System.Text.RegularExpressions;

namespace Soulspire.Server.Services;

/// <summary>Minimal request logging: method + path only. No query strings, no bodies, no PII.</summary>
public sealed partial class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    [GeneratedRegex(@"^([^?]+)")]
    private static partial Regex PathOnlyRegex();

    public async Task InvokeAsync(HttpContext context)
    {
        var path = PathOnlyRegex().Match(context.Request.Path.Value ?? "/").Value;
        logger.LogInformation("{Method} {Path}", context.Request.Method, path);
        await next(context);
    }
}
