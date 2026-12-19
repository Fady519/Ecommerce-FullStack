using E_commerce.Domain.Entities.BasketModule;
using E_commerce.Domain.Entities.IdentityModule;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Persistence.Data.DbContexts;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.CouponDTOs;
using E_commerce.Shared.DTOs.OrderDTOs;
using E_commerce.Shared.DTOs.ProductDTOs;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace E_commerce.IntegrationTests
{
    /// <summary>Coupons, the delivery phone number, customers cancelling their orders, and verified-buyer reviews.</summary>
    public class ReviewsCouponsAndCancelTests(CustomWebApplicationFactory<Program> factory)
        : IClassFixture<CustomWebApplicationFactory<Program>>
    {
        private const string Phone = "01012345678";

        [Fact]
        public async Task Coupon_TakesItsDiscount_RespectsItsLimit_AndCancellingGivesTheUseBack()
        {
            var productId = await NewProductAsync(price: 400, stock: 10);
            var code = $"T{Guid.NewGuid():N}"[..12].ToUpperInvariant();
            var a = await NewBuyerAsync(productId, quantity: 2);   // subtotal 800
            var b = await NewBuyerAsync(productId, quantity: 2);
            try
            {
                await using var scope = factory.Services.CreateAsyncScope();
                var coupons = scope.ServiceProvider.GetRequiredService<ICouponService>();
                var orders = scope.ServiceProvider.GetRequiredService<IOrderService>();
                var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();

                Assert.True((await coupons.CreateAsync(new CreateCouponDTO(code.ToLowerInvariant(), "Test", 15, null, 500, null, 1))).IsSuccess);

                // The preview and the order agree: 15 % of 800 = 120.
                var preview = await coupons.PreviewAsync(code, 800);
                Assert.Equal(120, preview.Value.Discount);
                var tooSmall = await coupons.PreviewAsync(code, 499);
                Assert.Equal("Coupon.MinSubtotal", tooSmall.Errors[0].Code);

                var delivery = await db.DeliveryMethods.OrderBy(d => d.ID).FirstAsync();
                var first = await orders.CreateOrderAsync(Order(a.BasketId, delivery.ID, code.ToLowerInvariant()), a.UserId, a.Email);
                Assert.True(first.IsSuccess);
                Assert.Equal(120, first.Value.Discount);
                Assert.Equal(800 - 120 + delivery.Price, first.Value.Total);
                Assert.Equal(code, first.Value.CouponCode);

                // MaxUses = 1: the second customer can't use it.
                var second = await orders.CreateOrderAsync(Order(b.BasketId, delivery.ID, code), b.UserId, b.Email);
                Assert.False(second.IsSuccess);
                Assert.Equal("Coupon.UsedUp", second.Errors[0].Code);

                // Cancelling the first order frees the use again.
                Assert.True((await orders.CancelMyOrderAsync(first.Value.Id, a.UserId)).IsSuccess);
                Assert.Equal(0, await db.Coupons.Where(c => c.Code == code).Select(c => c.Uses).SingleAsync());
            }
            finally
            {
                await CleanUpAsync([a, b], productId);
                await using var scope = factory.Services.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<StoreDbContext>().Coupons.Where(c => c.Code == code).ExecuteDeleteAsync();
            }
        }

        [Fact]
        public async Task Order_NeedsAPhoneNumber()
        {
            var productId = await NewProductAsync(price: 50, stock: 5);
            var buyer = await NewBuyerAsync(productId, quantity: 1);
            try
            {
                await using var scope = factory.Services.CreateAsyncScope();
                var orders = scope.ServiceProvider.GetRequiredService<IOrderService>();
                var deliveryId = await scope.ServiceProvider.GetRequiredService<StoreDbContext>().DeliveryMethods.Select(d => d.ID).FirstAsync();

                var noPhone = await orders.CreateOrderAsync(
                    new OrderDTO(buyer.BasketId, deliveryId, new AddressDTO("Test", "User", "Cairo", "Egypt", "1 Test St"), "CashOnDelivery"),
                    buyer.UserId, buyer.Email);
                Assert.Equal("Order.PhoneRequired", noPhone.Errors[0].Code);

                var withPhone = await orders.CreateOrderAsync(
                    new OrderDTO(buyer.BasketId, deliveryId, new AddressDTO("Test", "User", "Cairo", "Egypt", "1 Test St", "+201012345678"), "CashOnDelivery"),
                    buyer.UserId, buyer.Email);
                Assert.Equal(Phone, withPhone.Value.Address.Phone);   // stored as 01XXXXXXXXX
            }
            finally
            {
                await CleanUpAsync([buyer], productId);
            }
        }

        [Fact]
        public async Task Customer_CancelsOnlyTheirOwnUnshippedOrder_AndGetsTheStockBack()
        {
            var productId = await NewProductAsync(price: 50, stock: 10);
            var owner = await NewBuyerAsync(productId, quantity: 4);
            var stranger = await NewBuyerAsync(productId, quantity: 1);
            try
            {
                await using var scope = factory.Services.CreateAsyncScope();
                var orders = scope.ServiceProvider.GetRequiredService<IOrderService>();
                var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
                var deliveryId = await db.DeliveryMethods.Select(d => d.ID).FirstAsync();

                var order = (await orders.CreateOrderAsync(Order(owner.BasketId, deliveryId), owner.UserId, owner.Email)).Value;

                Assert.Equal("Order Not Found", (await orders.CancelMyOrderAsync(order.Id, stranger.UserId)).Errors[0].Code);
                Assert.True((await orders.CancelMyOrderAsync(order.Id, owner.UserId)).IsSuccess);
                Assert.Equal(10, await StockAsync(productId));

                // A shipped order can't be cancelled by the customer.
                var shipped = (await orders.CreateOrderAsync(Order(owner.BasketId, deliveryId), owner.UserId, owner.Email)).Value;
                Assert.True((await orders.UpdateOrderStatusAsync(shipped.Id, "Shipped")).IsSuccess);
                Assert.Equal("Order.CannotCancel", (await orders.CancelMyOrderAsync(shipped.Id, owner.UserId)).Errors[0].Code);
            }
            finally
            {
                await CleanUpAsync([owner, stranger], productId);
            }
        }

        [Fact]
        public async Task OnlyCustomersWhoReceivedTheProduct_CanReviewIt_AndTheRatingFollows()
        {
            var productId = await NewProductAsync(price: 50, stock: 10);
            var buyer = await NewBuyerAsync(productId, quantity: 1);
            try
            {
                await using var scope = factory.Services.CreateAsyncScope();
                var reviews = scope.ServiceProvider.GetRequiredService<IReviewService>();
                var orders = scope.ServiceProvider.GetRequiredService<IOrderService>();
                var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
                var deliveryId = await db.DeliveryMethods.Select(d => d.ID).FirstAsync();

                // Not received yet: no review.
                var early = await reviews.WriteReviewAsync(productId, buyer.UserId, new WriteReviewDTO(5, "Great"));
                Assert.Equal("Review.NotPurchased", early.Errors[0].Code);
                var order = (await orders.CreateOrderAsync(Order(buyer.BasketId, deliveryId), buyer.UserId, buyer.Email)).Value;
                Assert.False((await reviews.GetReviewsAsync(productId, buyer.UserId)).Value.CanReview);

                await orders.UpdateOrderStatusAsync(order.Id, "Shipped");
                await orders.UpdateOrderStatusAsync(order.Id, "Delivered");
                Assert.True((await reviews.GetReviewsAsync(productId, buyer.UserId)).Value.CanReview);

                Assert.True((await reviews.WriteReviewAsync(productId, buyer.UserId, new WriteReviewDTO(4, "Good value"))).IsSuccess);
                // Writing again edits the same review.
                Assert.True((await reviews.WriteReviewAsync(productId, buyer.UserId, new WriteReviewDTO(2, "Broke after a week"))).IsSuccess);

                var product = await db.Products.AsNoTracking().SingleAsync(p => p.ID == productId);
                Assert.Equal(1, product.RatingCount);
                Assert.Equal(2, product.RatingAverage);

                var visitorView = (await reviews.GetReviewsAsync(productId, null)).Value;
                Assert.Single(visitorView.Items);
                Assert.False(visitorView.Items[0].IsMine);
                Assert.Equal("Buyer T.", visitorView.Items[0].AuthorName);   // no full names in public

                Assert.True((await reviews.DeleteMyReviewAsync(productId, buyer.UserId)).IsSuccess);
                product = await db.Products.AsNoTracking().SingleAsync(p => p.ID == productId);
                Assert.Equal(0, product.RatingCount);
            }
            finally
            {
                await CleanUpAsync([buyer], productId);
            }
        }

        [Fact]
        public async Task CardPayment_ConfigIsPublic_AndCashOrdersHaveNothingToPay()
        {
            var config = await factory.CreateClient().GetAsync("/api/payment/config");
            Assert.Equal(System.Net.HttpStatusCode.OK, config.StatusCode);

            var productId = await NewProductAsync(price: 50, stock: 5);
            var buyer = await NewBuyerAsync(productId, quantity: 1);
            try
            {
                await using var scope = factory.Services.CreateAsyncScope();
                var orders = scope.ServiceProvider.GetRequiredService<IOrderService>();
                var payments = scope.ServiceProvider.GetRequiredService<IPaymentService>();
                var deliveryId = await scope.ServiceProvider.GetRequiredService<StoreDbContext>().DeliveryMethods.Select(d => d.ID).FirstAsync();
                var order = (await orders.CreateOrderAsync(Order(buyer.BasketId, deliveryId), buyer.UserId, buyer.Email)).Value;

                Assert.Equal("Payment.NotCard", (await payments.GetOrderPaymentAsync(order.Id, buyer.UserId)).Errors[0].Code);
                // Someone else's order looks like a missing one.
                Assert.Equal("Order Not Found", (await payments.GetOrderPaymentAsync(order.Id, "someone-else")).Errors[0].Code);
            }
            finally
            {
                await CleanUpAsync([buyer], productId);
            }
        }

        private static OrderDTO Order(string basketId, int deliveryId, string? coupon = null) =>
            new(basketId, deliveryId, new AddressDTO("Test", "User", "Cairo", "Egypt", "1 Test St", Phone), "CashOnDelivery", coupon);

        private async Task<int> StockAsync(int productId)
        {
            await using var scope = factory.Services.CreateAsyncScope();
            return await scope.ServiceProvider.GetRequiredService<StoreDbContext>().Products
                .Where(p => p.ID == productId).Select(p => p.Stock).SingleAsync();
        }

        private async Task<int> NewProductAsync(decimal price, int stock)
        {
            await using var scope = factory.Services.CreateAsyncScope();
            var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
            var product = new Product
            {
                Name = $"Feature test {Guid.NewGuid():N}",
                Description = "Created by an integration test.",
                PictureUrl = "images/products/placeholder.png",
                Price = price,
                Stock = stock,
                BrandId = await db.ProductBrands.OrderBy(b => b.ID).Select(b => b.ID).FirstAsync(),
                TypeId = await db.ProductTypes.OrderBy(t => t.ID).Select(t => t.ID).FirstAsync(),
            };
            db.Products.Add(product);
            await db.SaveChangesAsync();
            return product.ID;
        }

        private async Task<(string UserId, string Email, string BasketId)> NewBuyerAsync(int productId, int quantity)
        {
            await using var scope = factory.Services.CreateAsyncScope();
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

        private async Task CleanUpAsync(IEnumerable<(string UserId, string Email, string BasketId)> buyers, int productId)
        {
            await using var scope = factory.Services.CreateAsyncScope();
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
