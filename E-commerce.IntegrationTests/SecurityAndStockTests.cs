using System.Net;
using System.Text;
using E_commerce.Domain.Entities.BasketModule;
using E_commerce.Domain.Entities.IdentityModule;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Persistence.Data.DbContexts;
using E_commerce.Services.Exceptions;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.OrderDTOs;
using E_commerce.Shared.DTOs.ProductDTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace E_commerce.IntegrationTests
{
    /// <summary>
    /// Security rules that must never regress: which endpoints are public, security headers, safe uploads,
    /// safe picture URLs, overselling the last piece and the order status rules.
    /// </summary>
    public class SecurityAndStockTests : IClassFixture<CustomWebApplicationFactory<Program>>
    {
        private readonly CustomWebApplicationFactory<Program> _factory;
        private readonly HttpClient _client;

        public SecurityAndStockTests(CustomWebApplicationFactory<Program> factory)
        {
            _factory = factory;
            _client = factory.CreateClient();
        }

        // ---------- Endpoint access ----------

        /// <summary>
        /// Every endpoint needs a login (fallback policy) unless it is on this list. A new public endpoint
        /// must be added here on purpose; a forgotten [Authorize] can't open anything by accident.
        /// </summary>
        private static readonly HashSet<string> PublicEndpoints =
        [
            "GET api/Products", "GET api/Products/{id}", "GET api/Products/types", "GET api/Products/brands", "GET api/Products/stats",
            "POST api/Authentication/Login", "POST api/Authentication/Register", "GET api/Authentication/emailExists",
            "GET api/Basket", "GET api/Basket/{id}", "POST api/Basket", "DELETE api/Basket/{id}",
            "GET api/Order/DeliveryMethods",
            "GET api/products/{productId:int}/reviews",
            "POST api/Payment/webhook", "GET api/Payment/config",
            "GET /health",
        ];

        [Fact]
        public void OnlyTheListedEndpointsArePublic_AndAdminEndpointsNeedTheAdminPolicy()
        {
            var endpoints = _factory.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>().ToList();
            Assert.NotEmpty(endpoints);

            var anonymous = new List<string>();
            foreach (var endpoint in endpoints)
            {
                var methods = endpoint.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? ["GET"];
                var route = endpoint.RoutePattern.RawText ?? "";
                foreach (var method in methods)
                {
                    var name = $"{method} {route}";
                    if (endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null)
                        anonymous.Add(name);

                    if (route.StartsWith("api/admin", StringComparison.OrdinalIgnoreCase))
                    {
                        var policies = endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>().Select(a => a.Policy);
                        Assert.Contains("AdminOnly", policies);
                    }
                }
            }

            var unexpected = anonymous.Where(a => !PublicEndpoints.Contains(a)).ToList();
            Assert.True(unexpected.Count == 0, "Unexpected public endpoints: " + string.Join(", ", unexpected));
        }

        [Theory]
        [InlineData("/api/Account/profile")]
        [InlineData("/api/Basket/mine")]
        [InlineData("/api/Admin/orders")]
        public async Task PrivateEndpoints_WithoutToken_Return401(string url)
        {
            var response = await _client.GetAsync(url);
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }

        [Fact]
        public async Task Health_IsPublic()
        {
            var response = await _client.GetAsync("/health");
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        // ---------- Headers ----------

        [Theory]
        [InlineData("/api/products")]
        [InlineData("/api/does-not-exist")]
        public async Task Responses_CarrySecurityHeaders_EvenErrors(string url)
        {
            var response = await _client.GetAsync(url);

            Assert.Equal("nosniff", Header(response, "X-Content-Type-Options"));
            Assert.Equal("DENY", Header(response, "X-Frame-Options"));
            Assert.Contains("frame-ancestors 'none'", Header(response, "Content-Security-Policy"));
            Assert.False(response.Headers.Contains("Server"));
        }

        private static string Header(HttpResponseMessage response, string name) =>
            response.Headers.TryGetValues(name, out var values) ? string.Join(",", values)
            : response.Content.Headers.TryGetValues(name, out var contentValues) ? string.Join(",", contentValues)
            : "";

        // ---------- Uploads ----------

        private static readonly byte[] TinyPng =
        [
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        ];

        [Fact]
        public async Task Upload_IgnoresTheClientFileName_AndKeepsTheFileInsideItsFolder()
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var images = scope.ServiceProvider.GetRequiredService<IImageService>();
            var webRoot = Path.GetFullPath(scope.ServiceProvider.GetRequiredService<IWebHostEnvironment>().WebRootPath);

            var url = await images.SaveImageAsync(FormFile(TinyPng, "../../../evil.aspx"), "products");
            try
            {
                Assert.Matches(@"^products/[0-9a-f\-]{36}\.png$", url);
                var path = Path.GetFullPath(Path.Combine(webRoot, url));
                Assert.StartsWith(Path.Combine(webRoot, "products"), path);
                Assert.True(File.Exists(path));
            }
            finally
            {
                images.DeleteImage(url);
            }
        }

        [Theory]
        [InlineData("<html><script>alert(1)</script></html>")]
        [InlineData("<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>")]
        public async Task Upload_RejectsFilesThatAreNotPictures(string content)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var images = scope.ServiceProvider.GetRequiredService<IImageService>();

            await Assert.ThrowsAsync<InvalidImageException>(() =>
                images.SaveImageAsync(FormFile(Encoding.UTF8.GetBytes(content), "photo.png"), "products"));
        }

        private static FormFile FormFile(byte[] bytes, string fileName)
        {
            var stream = new MemoryStream(bytes);
            return new FormFile(stream, 0, bytes.Length, "Image", fileName)
            {
                Headers = new HeaderDictionary(),
                ContentType = "image/png",
            };
        }

        [Theory]
        [InlineData("javascript:alert(1)")]
        [InlineData("http://example.com/x.png")]
        [InlineData("../../appsettings.json")]
        public async Task CreateProduct_RejectsUnsafePictureUrls(string pictureUrl)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var products = scope.ServiceProvider.GetRequiredService<IProductService>();

            var result = await products.CreateProductAsync(new ProductCreateDto
            {
                Name = "Unsafe picture test",
                Description = "test",
                Price = 1,
                Stock = 1,
                BrandId = await db.ProductBrands.Select(b => b.ID).FirstAsync(),
                TypeId = await db.ProductTypes.Select(t => t.ID).FirstAsync(),
                PictureUrl = pictureUrl,
            });

            Assert.False(result.IsSuccess);
            Assert.Equal("Product.InvalidPictureUrl", result.Errors[0].Code);
        }

        // ---------- Stock and order status ----------

        [Fact]
        public async Task TwoCustomers_BuyingTheLastPiece_OnlyOneOrderSucceeds()
        {
            // A product of its own with exactly one piece left, so no other test touches its stock.
            var productId = await NewTestProductAsync(stock: 1);

            var buyers = new List<(string UserId, string Email, string BasketId)>();
            try
            {
                for (var i = 0; i < 2; i++)
                    buyers.Add(await NewBuyerWithBasketAsync(productId, quantity: 1));

                var results = await Task.WhenAll(buyers.Select(async b =>
                {
                    await using var scope = _factory.Services.CreateAsyncScope();
                    var orders = scope.ServiceProvider.GetRequiredService<IOrderService>();
                    var deliveryId = await scope.ServiceProvider.GetRequiredService<StoreDbContext>().DeliveryMethods.Select(d => d.ID).FirstAsync();
                    return await orders.CreateOrderAsync(
                        new OrderDTO(b.BasketId, deliveryId, new AddressDTO("Test", "User", "Cairo", "Egypt", "1 Test St", "01012345678"), "CashOnDelivery"),
                        b.UserId, b.Email);
                }));

                Assert.Equal(1, results.Count(r => r.IsSuccess));
                Assert.Contains(results, r => !r.IsSuccess && r.Errors[0].Code == "Order.OutOfStock");

                await using var check = _factory.Services.CreateAsyncScope();
                var stock = await check.ServiceProvider.GetRequiredService<StoreDbContext>()
                    .Products.Where(p => p.ID == productId).Select(p => p.Stock).SingleAsync();
                Assert.Equal(0, stock);
            }
            finally
            {
                await CleanUpAsync(buyers, productId);
            }
        }

        [Fact]
        public async Task OrderStatus_FollowsTheRules_AndCancellingGivesTheStockBack()
        {
            const int stockBefore = 10;
            var productId = await NewTestProductAsync(stock: stockBefore);

            var buyer = await NewBuyerWithBasketAsync(productId, quantity: 3);
            try
            {
                await using var scope = _factory.Services.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
                var orders = scope.ServiceProvider.GetRequiredService<IOrderService>();
                var deliveryId = await db.DeliveryMethods.Select(d => d.ID).FirstAsync();

                var created = await orders.CreateOrderAsync(
                    new OrderDTO(buyer.BasketId, deliveryId, new AddressDTO("Test", "User", "Cairo", "Egypt", "1 Test St", "01012345678"), "CashOnDelivery"),
                    buyer.UserId, buyer.Email);
                Assert.True(created.IsSuccess);
                var orderId = created.Value.Id;

                // Pending -> Delivered skips shipping: refused.
                var skip = await orders.UpdateOrderStatusAsync(orderId, "Delivered");
                Assert.False(skip.IsSuccess);
                Assert.Equal("Order.InvalidTransition", skip.Errors[0].Code);

                // Pending -> Cancelled: allowed, and the 3 pieces go back.
                Assert.True((await orders.UpdateOrderStatusAsync(orderId, "Cancelled")).IsSuccess);
                await using var check = _factory.Services.CreateAsyncScope();
                var stock = await check.ServiceProvider.GetRequiredService<StoreDbContext>()
                    .Products.Where(p => p.ID == productId).Select(p => p.Stock).SingleAsync();
                Assert.Equal(stockBefore, stock);

                // Cancelled is final.
                Assert.False((await orders.UpdateOrderStatusAsync(orderId, "Pending")).IsSuccess);
            }
            finally
            {
                await CleanUpAsync([buyer], productId);
            }
        }

        private async Task<(string UserId, string Email, string BasketId)> NewBuyerWithBasketAsync(int productId, int quantity)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

            var email = $"buyer-{Guid.NewGuid():N}@test.local";
            var user = new ApplicationUser { UserName = email, Email = email, DisplayName = "Buyer Test" };
            Assert.True((await users.CreateAsync(user, "Test@12345")).Succeeded);

            var basketId = $"test-basket-{Guid.NewGuid():N}";
            db.Baskets.Add(new CustomerBasket
            {
                ID = basketId,
                UserId = user.Id,
                Items = [new BasketItem { ProductId = productId, Quantity = quantity }],
            });
            await db.SaveChangesAsync();
            return (user.Id, email, basketId);
        }

        private async Task<int> NewTestProductAsync(int stock)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var product = new E_commerce.Domain.Entities.ProductModule.Product
            {
                Name = $"Stock test {Guid.NewGuid():N}",
                Description = "Created by an integration test.",
                PictureUrl = "images/products/placeholder.png",
                Price = 10,
                Stock = stock,
                BrandId = await db.ProductBrands.OrderBy(b => b.ID).Select(b => b.ID).FirstAsync(),
                TypeId = await db.ProductTypes.OrderBy(t => t.ID).Select(t => t.ID).FirstAsync(),
            };
            db.Products.Add(product);
            await db.SaveChangesAsync();
            return product.ID;
        }

        private async Task CleanUpAsync(IEnumerable<(string UserId, string Email, string BasketId)> buyers, int productId)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            foreach (var b in buyers)
            {
                await db.Orders.Where(o => o.UserId == b.UserId).ExecuteDeleteAsync();
                await db.Baskets.Where(x => x.ID == b.BasketId).ExecuteDeleteAsync();
                var user = await users.FindByIdAsync(b.UserId);
                if (user is not null) await users.DeleteAsync(user);
            }
            await db.Products.Where(p => p.ID == productId).ExecuteDeleteAsync();
        }
    }
}
