namespace E_Commerce.Web.Infrastructure
{
    /// <summary>
    /// Security headers on every API response (errors included, because they are added in OnStarting).
    /// The API only returns JSON and pictures, so the policy is strict: nothing may be framed, sniffed or run.
    /// Swagger UI (Development, or when Swagger:Enabled is on) needs its own scripts and styles, so it is left out.
    /// </summary>
    public sealed class SecurityHeadersMiddleware(RequestDelegate next)
    {
        public Task InvokeAsync(HttpContext context)
        {
            context.Response.OnStarting(() =>
            {
                var headers = context.Response.Headers;
                headers["X-Content-Type-Options"] = "nosniff";
                headers["X-Frame-Options"] = "DENY";
                headers["Referrer-Policy"] = "no-referrer";
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()";
                headers["Cross-Origin-Opener-Policy"] = "same-origin";
                if (!context.Request.Path.StartsWithSegments("/swagger"))
                    headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
                // API answers are personal (orders, basket, profile): never stored by browsers or proxies.
                if (context.Request.Path.StartsWithSegments("/api") && !headers.ContainsKey("Cache-Control"))
                    headers.CacheControl = "no-store";
                headers.Remove("Server");
                headers.Remove("X-Powered-By");
                return Task.CompletedTask;
            });
            return next(context);
        }
    }
}
