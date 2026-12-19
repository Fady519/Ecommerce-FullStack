using System.Text.Json;
using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Persistence.Data.DbContexts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace E_commerce.Persistence.Data.DataSeed
{
    /// <summary>
    /// Seeds the catalog from the JSON files in JsonFiles/ and keeps it up to date. Runs on every start and only
    /// adds what is missing, so it never duplicates or overwrites the admin's edits:
    /// 1. an empty database gets the categories, brands, delivery methods and the original products;
    /// 2. the full catalog (catalog.json) is added once, together with a one-time clean-up of the original data
    ///    (renamed categories, products moved to the right category, test products hidden).
    /// </summary>
    public class DataInitializer(StoreDbContext dbContext, ILogger<DataInitializer> logger) : IDataInitializer
    {
        private static readonly JsonSerializerOptions JsonOptions = new() { PropertyNameCaseInsensitive = true };

        /// <summary>Products of the full catalog keep their pictures here; finding one means the catalog was added.</summary>
        public const string CatalogPicturePrefix = "images/catalog/";

        public const string WelcomeCoupon = "WELCOME10";

        /// <summary>Old category names and what they are called now.</summary>
        private static readonly Dictionary<string, string> RenamedTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Accessories & Footwear"] = "Shoes",
            ["Mobile"] = "Smartphones",
            ["TVs"] = "Home & Kitchen",
        };

        /// <summary>Original products that were in the wrong category.</summary>
        private static readonly Dictionary<string, string> MovedProducts = new(StringComparer.OrdinalIgnoreCase)
        {
            ["Knitted Sweater"] = "Tops",
            ["Wool Scarf"] = "Bags & Accessories",
            ["Vintage Aviator Sunglasses"] = "Bags & Accessories",
            ["Leather Oxford Shoes"] = "Shoes",
            ["Casual Sneakers"] = "Shoes",
            ["Pro Wireless Headphones"] = "Electronics & Audio",
            ["Smart Fitness Tracker Band"] = "Electronics & Audio",
        };

        /// <summary>Test products typed in by hand on the live admin console: hidden, not deleted (orders may point at them).</summary>
        private static readonly string[] TestProducts = ["Fady T-Sheert", "Phone", "Television"];

        public async Task InitializeAsync()
        {
            // No try/catch on purpose: if seeding fails the app must NOT start half-empty and hide the error.
            if (!await dbContext.DeliveryMethods.AnyAsync())
                dbContext.DeliveryMethods.AddRange(await ReadAsync<DeliveryMethod>("delivery.json"));

            // A first coupon so the checkout's discount field has something real to try; the admin manages the rest.
            if (!await dbContext.Coupons.AnyAsync())
                dbContext.Coupons.Add(new Coupon
                {
                    Code = WelcomeCoupon,
                    Description = "10% off orders of EGP 500 or more",
                    PercentOff = 10,
                    MinSubtotal = 500,
                });

            var catalogMissing = !await dbContext.Products.AnyAsync(P => P.PictureUrl.StartsWith(CatalogPicturePrefix));
            if (catalogMissing)
                await RenameOldTypesAsync();

            await AddMissingNamesAsync(await ReadAsync<NameRow>("types.json"), dbContext.ProductTypes, N => new ProductType { Name = N }, T => T.Name);
            await AddMissingNamesAsync(await ReadAsync<NameRow>("brands.json"), dbContext.ProductBrands, N => new ProductBrand { Name = N }, B => B.Name);
            await dbContext.SaveChangesAsync();

            if (!await dbContext.Products.AnyAsync())
                await AddProductsAsync(await ReadAsync<ProductRow>("products.json"));

            if (catalogMissing)
            {
                var catalog = await ReadAsync<ProductRow>("catalog.json");
                await CleanUpOriginalProductsAsync();
                await AddMissingNamesAsync(catalog.Select(R => new NameRow(R.Brand)), dbContext.ProductBrands, N => new ProductBrand { Name = N }, B => B.Name);
                await dbContext.SaveChangesAsync();
                var added = await AddProductsAsync(catalog);
                await RemoveUnusedBrandsAsync();
                logger.LogInformation("Full catalog added: {Count} products.", added);
            }
        }

        private async Task RenameOldTypesAsync()
        {
            var types = await dbContext.ProductTypes.ToListAsync();
            foreach (var type in types)
            {
                if (RenamedTypes.TryGetValue(type.Name, out var newName)
                    && !types.Any(T => T.Name.Equals(newName, StringComparison.OrdinalIgnoreCase)))
                    type.Name = newName;
            }
            await dbContext.SaveChangesAsync();
        }

        private async Task CleanUpOriginalProductsAsync()
        {
            var typeIds = await dbContext.ProductTypes.ToDictionaryAsync(T => T.Name, T => T.ID, StringComparer.OrdinalIgnoreCase);
            var products = await dbContext.Products.ToListAsync();
            foreach (var product in products)
            {
                if (MovedProducts.TryGetValue(product.Name, out var typeName) && typeIds.TryGetValue(typeName, out var typeId))
                    product.TypeId = typeId;
                if (TestProducts.Contains(product.Name, StringComparer.OrdinalIgnoreCase))
                    product.IsActive = false;
            }
            await dbContext.SaveChangesAsync();
        }

        /// <summary>
        /// Runs after the catalog is in, so only brands nothing points at (e.g. a test brand typed in by hand) go.
        /// </summary>
        private async Task RemoveUnusedBrandsAsync()
        {
            await dbContext.ProductBrands
                .Where(B => !dbContext.Products.Any(P => P.BrandId == B.ID))
                .ExecuteDeleteAsync();
        }

        private async Task<int> AddProductsAsync(IEnumerable<ProductRow> rows)
        {
            // Products name their brand and type ("ZARA", "Tops") instead of guessing ids like 1, 2, 3.
            var brandIds = await dbContext.ProductBrands.ToDictionaryAsync(B => B.Name, B => B.ID, StringComparer.OrdinalIgnoreCase);
            var typeIds = await dbContext.ProductTypes.ToDictionaryAsync(T => T.Name, T => T.ID, StringComparer.OrdinalIgnoreCase);
            var existing = (await dbContext.Products.Select(P => P.Name).ToListAsync()).ToHashSet(StringComparer.OrdinalIgnoreCase);

            foreach (var row in rows.Where(R => !existing.Contains(R.Name)))
            {
                if (!brandIds.TryGetValue(row.Brand, out var brandId) || !typeIds.TryGetValue(row.Type, out var typeId))
                    throw new InvalidOperationException($"Seed data: unknown brand '{row.Brand}' or type '{row.Type}' for '{row.Name}'.");

                dbContext.Products.Add(new Product
                {
                    Name = row.Name,
                    Description = row.Description,
                    Price = row.Price,
                    Stock = row.Stock,
                    PictureUrl = row.PictureUrl,
                    BrandId = brandId,
                    TypeId = typeId,
                });
            }
            return await dbContext.SaveChangesAsync();
        }

        private static async Task AddMissingNamesAsync<TEntity>(
            IEnumerable<NameRow> rows, DbSet<TEntity> set, Func<string, TEntity> create, System.Linq.Expressions.Expression<Func<TEntity, string>> name)
            where TEntity : class
        {
            var existing = (await set.Select(name).ToListAsync()).ToHashSet(StringComparer.OrdinalIgnoreCase);
            foreach (var newName in rows.Select(R => R.Name).Distinct(StringComparer.OrdinalIgnoreCase).Where(N => !existing.Contains(N)))
                set.Add(create(newName));
        }

        /// <summary>
        /// Reads a seed file that is compiled into this dll (see the csproj: EmbeddedResource),
        /// so it works the same on the developer machine and on the server.
        /// </summary>
        private static async Task<List<T>> ReadAsync<T>(string fileName)
        {
            var resourceName = $"SeedData.{fileName}";
            await using var stream = typeof(DataInitializer).Assembly.GetManifestResourceStream(resourceName)
                ?? throw new FileNotFoundException($"Seed file '{fileName}' is not embedded in the Persistence dll.");
            return await JsonSerializer.DeserializeAsync<List<T>>(stream, JsonOptions)
                ?? throw new InvalidDataException($"Seed file '{fileName}' is empty.");
        }

        // Shapes of the JSON rows (they are not entities: products name their brand/type).
        private sealed record NameRow(string Name);
        private sealed record ProductRow(string Name, string Description, decimal Price, int Stock, string PictureUrl, string Brand, string Type);
    }
}
