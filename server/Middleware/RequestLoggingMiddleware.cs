namespace Soulspire.Server.Services;

/// <summary>Minimal request logging: method + path only. No query strings, no bodies, no PII.</summary>
public sealed class RequestLoggingMiddleware(RequestDelegate next, ILogger<RequestLoggingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var path = context.Request.Path.Value;
        logger.LogInformation("{Method} {Path}", context.Request.Method, string.IsNullOrEmpty(path) ? "/" : path);
        await next(context);
    }
}
