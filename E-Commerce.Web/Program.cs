using E_Commerce.Web.Infrastructure;
using E_Commerce.Web.Extensions;

namespace E_Commerce.Web
{
    public class Program
    {
        public static async Task Main(string[] args)
        {
            var builder = WebApplication.CreateBuilder(args);

            // No "Server: Kestrel" header: don't advertise the stack.
            builder.WebHost.ConfigureKestrel(options => options.AddServerHeader = false);

            #region Add services to the container

            builder.Services
                .AddApiServices(builder.Configuration)
                .AddPersistence(builder.Configuration)
                .AddBusinessServices()
                .AddJwtAuthentication(builder.Configuration);

            #endregion

            var app = builder.Build();

            #region Database migration and seeding

            // One-off command (doesn't start the web server): dotnet run --project E-Commerce.Web -- --seed-demo
            if (args.Contains("--seed-demo"))
            {
                await app.SeedDemoDataAsync();
                return;
            }

            // On by default in Development only (appsettings.Development.json). On the server the database is
            // updated on purpose, not as a side effect of the app restarting.
            if (app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
                await app.MigrateAndSeedAsync();

            #endregion

            #region Configure the HTTP request pipeline

            app.UseMiddleware<SecurityHeadersMiddleware>();

            app.UseExceptionHandler();
            // Empty error responses (unknown route 404, 401, 405...) get a Problem Details body too.
            app.UseStatusCodePages();

            // API docs: on in Development, off in Production unless Swagger:Enabled = true.
            // Security never depends on hiding the docs (every endpoint is authorized and tested),
            // but a live shop has no reason to publish its whole API surface.
            if (app.Configuration.GetValue("Swagger:Enabled", app.Environment.IsDevelopment()))
            {
                app.UseSwagger();
                app.UseSwaggerUI(options =>
                {
                    options.SwaggerEndpoint("/swagger/v1/swagger.json", "E-Commerce API v1");
                });
            }

            if (!app.Environment.IsDevelopment())
            {
                // Locally the React app calls http://localhost:5163; a redirect would break its CORS preflight.
                app.UseHttpsRedirection();
            }

            app.UseStaticFiles();

            app.UseCors(ServiceCollectionExtensions.FrontendCorsPolicy);

            app.UseAuthentication();  // 1) who are you?

            // After CORS (the React app can read a 429) and after authentication (limits are per user when signed in).
            app.UseRateLimiter();

            app.UseAuthorization();   // 2) are you allowed?

            // After CORS and auth: a cached catalog response still gets the right CORS headers.
            app.UseOutputCache();

            app.MapControllers();
            app.MapHealthChecks("/health").AllowAnonymous().DisableRateLimiting();

            #endregion

            await app.RunAsync();
        }
    }
}
public partial class Program { }
