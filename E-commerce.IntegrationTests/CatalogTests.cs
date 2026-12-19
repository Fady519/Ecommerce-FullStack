using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Persistence.Data.DataSeed;
using E_commerce.Persistence.Data.DbContexts;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace E_commerce.IntegrationTests
{
    /// <summary>
    /// The storefront catalog: the seeded full catalog, hidden products, real numbers and paging.
    /// </summary>
    public class CatalogTests : IClassFixture<CustomWebApplicationFactory<Program>>
    {
        private readonly CustomWebApplicationFactory<Program> _factory;
        private readonly HttpClient _client;

        public CatalogTests(CustomWebApplicationFactory<Program> factory)
        {
            _factory = factory;
            _client = factory.CreateClient();
        }

        [Fact]
        public async Task FullCatalog_IsSeeded_AndSeedingTwiceAddsNothing()
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();

            var catalogCount = await db.Products.CountAsync(P => P.PictureUrl.StartsWith(DataInitializer.CatalogPicturePrefix));
            Assert.True(catalogCount >= 100, $"Expected the full catalog, found {catalogCount} products.");
            Assert.False(await db.ProductTypes.AnyAsync(T => T.Name == "Accessories & Footwear"), "Old category name left behind.");

            var before = await db.Products.CountAsync();
            await scope.ServiceProvider.GetRequiredKeyedService<IDataInitializer>("Default").InitializeAsync();
            Assert.Equal(before, await db.Products.CountAsync());
        }

        [Fact]
        public async Task HiddenProduct_IsNotSold_ButTheAdminStillSeesIt()
        {
            var productId = await NewProductAsync(isActive: false);
            try
            {
                // Not on the product page.
                Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/products/{productId}")).StatusCode);

                // Not in the list, not even when searched for by name.
                var name = await NameOfAsync(productId);
                using (var list = JsonDocument.Parse(await _client.GetStringAsync($"/api/products?search={Uri.EscapeDataString(name)}&pageSize=48")))
                    Assert.Equal(0, list.RootElement.GetProperty("count").GetInt32());

                // Can't go into a basket.
                var basket = await _client.PostAsJsonAsync("/api/basket", new
                {
                    id = $"test-basket-{Guid.NewGuid():N}",
                    items = new[] { new { id = productId, quantity = 1 } },
                });
                Assert.Equal(HttpStatusCode.NotFound, basket.StatusCode);

                // The admin console still lists it (so it can be shown again).
                await using var scope = _factory.Services.CreateAsyncScope();
                var products = scope.ServiceProvider.GetRequiredService<IProductService>();
                var admin = await products.GetAllProductsAsync(new ProductQueryParams { Search = name }, includeInactive: true);
                Assert.Contains(admin.Data, P => P.Id == productId && !P.IsActive);
            }
            finally
            {
                await DeleteProductAsync(productId);
            }
        }

        [Fact]
        public async Task Stats_AreCountedFromTheDatabase()
        {
            using var json = JsonDocument.Parse(await _client.GetStringAsync("/api/products/stats"));
            var root = json.RootElement;

            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var active = db.Products.Where(P => P.IsActive);

            Assert.Equal(await active.CountAsync(), root.GetProperty("products").GetInt32());
            Assert.Equal(await active.Select(P => P.TypeId).Distinct().CountAsync(), root.GetProperty("categories").GetInt32());
            Assert.Equal(await active.Select(P => P.BrandId).Distinct().CountAsync(), root.GetProperty("brands").GetInt32());
        }

        [Fact]
        public async Task PublicBrandsAndTypes_OnlyListWhatIsOnSale()
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var emptyBrand = new ProductBrand { Name = $"Empty {Guid.NewGuid():N}"[..20] };
            db.ProductBrands.Add(emptyBrand);
            await db.SaveChangesAsync();
            try
            {
                var products = scope.ServiceProvider.GetRequiredService<IProductService>();
                Assert.DoesNotContain(await products.GetAllBrandsAsync(inUseOnly: true), B => B.Id == emptyBrand.ID);
                Assert.Contains(await products.GetAllBrandsAsync(), B => B.Id == emptyBrand.ID);

                var activeTypeIds = await db.Products.Where(P => P.IsActive).Select(P => P.TypeId).Distinct().ToListAsync();
                Assert.All(await products.GetAllTypesAsync(inUseOnly: true), T => Assert.Contains(T.Id, activeTypeIds));
            }
            finally
            {
                db.ProductBrands.Remove(emptyBrand);
                await db.SaveChangesAsync();
            }
        }

        [Fact]
        public async Task PageSize_IsCapped()
        {
            using var json = JsonDocument.Parse(await _client.GetStringAsync("/api/products?pageSize=500"));
            Assert.Equal(ProductQueryParams.MaxPageSize, json.RootElement.GetProperty("pageSize").GetInt32());
            Assert.True(json.RootElement.GetProperty("data").GetArrayLength() <= ProductQueryParams.MaxPageSize);
        }

        private async Task<int> NewProductAsync(bool isActive)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var product = new Product
            {
                Name = $"Hidden test {Guid.NewGuid():N}",
                Description = "Created by an integration test.",
                PictureUrl = "images/products/placeholder.png",
                Price = 10,
                Stock = 5,
                IsActive = isActive,
                BrandId = await db.ProductBrands.OrderBy(B => B.ID).Select(B => B.ID).FirstAsync(),
                TypeId = await db.ProductTypes.OrderBy(T => T.ID).Select(T => T.ID).FirstAsync(),
            };
            db.Products.Add(product);
            await db.SaveChangesAsync();
            return product.ID;
        }

        private async Task<string> NameOfAsync(int productId)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            return await scope.ServiceProvider.GetRequiredService<StoreDbContext>().Products
                .Where(P => P.ID == productId).Select(P => P.Name).SingleAsync();
        }

        private async Task DeleteProductAsync(int productId)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<StoreDbContext>().Products
                .Where(P => P.ID == productId).ExecuteDeleteAsync();
        }
    }
}
