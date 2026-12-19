using E_commerce.Services.Mapping;
using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities.BasketModule;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Services.Exceptions;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.CommonResult;
using E_commerce.Shared.DTOs.BasketDTOs;
using E_commerce.Shared.DTOs.OrderDTOs;
using E_commerce.Services.Specifications;
using Microsoft.Extensions.Configuration;
using Stripe;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.Services
{
    public class PaymentService : IPaymentService
    {
        private readonly IBasketRepository basketRepository;
        private readonly IUnitOfWork unitOfWork;
        private readonly IConfiguration configuration;
        private readonly IPictureUrlBuilder pictures;

        public PaymentService(IBasketRepository basketRepository , IUnitOfWork unitOfWork , IConfiguration configuration,
            IPictureUrlBuilder pictures)
        {
            this.basketRepository = basketRepository;
            this.unitOfWork = unitOfWork;
            this.configuration = configuration;
            this.pictures = pictures;
        }

        public async Task<BasketDTO> CreateOrUpdatePaymentIntentAsync(string BasketId, string userId, string? couponCode = null)
        {

            // 1 ) Configure Stripe => Download Package "Stripe.Net"
            // 2 ) Get Basket Id
            
           

            StripeConfiguration.ApiKey = configuration["Stripe:SecretKey"];

            var Basket = await basketRepository.GetBasketAsync(BasketId);
            // Someone else's basket looks exactly like a missing one (404).
            if(Basket == null || !Basket.CanBeUsedBy(userId))
            {
                throw new BasketNotFoundException(BasketId);
            }

            // 3 ) Amount — always from the catalog price (the basket is loaded with its products), never from the client.

            // A delivery method must be chosen before paying: its price is part of the amount.
            if (Basket.DeliveryMethodId is not int deliveryMethodId)
                throw new DeliveryMethodNotFoundException(null);
            var DeliveryMethod = await unitOfWork.GetRepository<DeliveryMethod, int>().GetById(deliveryMethodId)
                ?? throw new DeliveryMethodNotFoundException(deliveryMethodId);

            var subtotal = Basket.Items.Sum(item => item.Quantity * item.Product.Price);
            decimal discount = 0;
            if (!string.IsNullOrWhiteSpace(couponCode))
            {
                var coupon = await CouponService.FindUsableAsync(unitOfWork, couponCode, subtotal);
                if (coupon.IsFailure) throw new InvalidCouponException(coupon.Errors[0].Description);
                discount = coupon.Value.DiscountFor(subtotal);
            }
            var total = subtotal - discount + DeliveryMethod.Price;

            // Stripe wants the smallest unit (piastres): 120.50 EGP → 12050.
            // The old code cast to long BEFORE multiplying, so 120.50 became 12000 (the .50 was lost).
            var BasketAmount = (long)Math.Round(total * 100, MidpointRounding.AwayFromZero);

            // 4 ) Create PaymentIntent
            var PaymentService = new PaymentIntentService();
            if(Basket.PaymentIntentId == null)
            {
                var options = new PaymentIntentCreateOptions()
                {
                    Amount = BasketAmount,
                    Currency = "egp", // product prices are in Egyptian pounds
                    // Stripe decides which payment methods to offer (cards are always included).
                    AutomaticPaymentMethods = new PaymentIntentAutomaticPaymentMethodsOptions { Enabled = true }
                };
                var PaymentIntent = await PaymentService.CreateAsync(options);
                Basket.PaymentIntentId = PaymentIntent.Id;
                Basket.ClientSecret = PaymentIntent.ClientSecret;
            }
            // Update
            else
            {
                var options = new PaymentIntentUpdateOptions()
                {
                    Amount = BasketAmount,
                };
                await PaymentService.UpdateAsync(Basket.PaymentIntentId, options);

            }

            var saved = await basketRepository.CreateOrUpdateBasketAsync(Basket);
            return saved.ToDto(pictures);

        }

        public async Task<bool> ProcessWebhookAsync(string json, string signature)
        {
            try
            {
                var stripeEvent = Stripe.EventUtility.ConstructEvent(json, signature, configuration["Stripe:WebhookSecret"]);

                if (stripeEvent.Type == "payment_intent.succeeded")
                {
                    var paymentIntent = stripeEvent.Data.Object as Stripe.PaymentIntent;
                    await UpdateOrderStatusFromPaymentAsync(paymentIntent!.Id, true);
                }
                else if (stripeEvent.Type == "payment_intent.payment_failed")
                {
                    var paymentIntent = stripeEvent.Data.Object as Stripe.PaymentIntent;
                    await UpdateOrderStatusFromPaymentAsync(paymentIntent!.Id, false);
                }

                return true;
            }
            catch (Stripe.StripeException)
            {
                return false;
            }
        }

        private async Task UpdateOrderStatusFromPaymentAsync(string paymentIntentId, bool isSuccess)
        {
            var orderRepo = unitOfWork.GetRepository<Order, Guid>();
            var spec = new OrderWithPaymentIntentSpecifications(paymentIntentId);
            var order = await orderRepo.GetById(spec);

            // Only an unpaid order changes: a late or repeated event must not undo "Shipped" or "Cancelled".
            if (order is not null && order.Status is OrderStatus.Pending or OrderStatus.PaymentFailed)
            {
                order.Status = isSuccess ? OrderStatus.PaymentReceived : OrderStatus.PaymentFailed;
                orderRepo.Update(order);
                await unitOfWork.SaveChangesAsync();
            }
        }

        public PaymentConfigDTO GetConfig()
        {
            var key = configuration["Stripe:PublishableKey"];
            return new PaymentConfigDTO(string.IsNullOrWhiteSpace(key) ? null : key, key?.StartsWith("pk_test_") ?? true);
        }

        /// <summary>Stripe's smallest unit: 120.50 EGP → 12050.</summary>
        private static long ToMinorUnits(decimal amount) => (long)Math.Round(amount * 100, MidpointRounding.AwayFromZero);

        /// <summary>The customer's own card order, loaded with what the total needs.</summary>
        private async Task<Result<Order>> FindCardOrderAsync(Guid orderId, string userId)
        {
            var order = await unitOfWork.GetRepository<Order, Guid>().GetById(new OrderSpecifications(orderId, userId));
            if (order is null) return Errors.NotFound("Order Not Found");
            if (order.PaymentMethod != Domain.Entities.OrderModule.PaymentMethod.Card || string.IsNullOrEmpty(order.PaymentIntentId))
                return Errors.Validation("Payment.NotCard", "This order is paid on delivery.");
            return order;
        }

        public async Task<Result<OrderPaymentDTO>> GetOrderPaymentAsync(Guid orderId, string userId)
        {
            var found = await FindCardOrderAsync(orderId, userId);
            if (found.IsFailure) return found.Errors.ToList();
            var order = found.Value;
            if (order.Status is not (OrderStatus.Pending or OrderStatus.PaymentFailed))
                return new OrderPaymentDTO(order.ID, null, order.GetTotal(), order.Status == OrderStatus.Cancelled ? "cancelled" : "succeeded");

            StripeConfiguration.ApiKey = configuration["Stripe:SecretKey"];
            var intents = new PaymentIntentService();
            var intent = await intents.GetAsync(order.PaymentIntentId);
            if (intent.Status == "succeeded")
            {
                await MarkPaidAsync(order, intent);
                return new OrderPaymentDTO(order.ID, null, order.GetTotal(), "succeeded");
            }

            // The intent must charge exactly what the order says (prices and the coupon come from the server).
            var expected = ToMinorUnits(order.GetTotal());
            if (intent.Amount != expected)
                intent = await intents.UpdateAsync(intent.Id, new PaymentIntentUpdateOptions { Amount = expected });

            return new OrderPaymentDTO(order.ID, intent.ClientSecret, order.GetTotal(), "requires_payment");
        }

        public async Task<Result<OrderToReturnDTO>> ConfirmOrderPaymentAsync(Guid orderId, string userId)
        {
            var found = await FindCardOrderAsync(orderId, userId);
            if (found.IsFailure) return found.Errors.ToList();
            var order = found.Value;
            if (order.Status is OrderStatus.Pending or OrderStatus.PaymentFailed)
            {
                StripeConfiguration.ApiKey = configuration["Stripe:SecretKey"];
                var intent = await new PaymentIntentService().GetAsync(order.PaymentIntentId);
                if (intent.Status == "succeeded")
                    await MarkPaidAsync(order, intent);
                else if (intent.Status == "requires_payment_method" && intent.LastPaymentError is not null)
                {
                    order.Status = OrderStatus.PaymentFailed;
                    unitOfWork.GetRepository<Order, Guid>().Update(order);
                    await unitOfWork.SaveChangesAsync();
                }
            }
            return order.ToDto(pictures);
        }

        public async Task PrepareCancelAsync(Guid orderId, string userId)
        {
            var found = await FindCardOrderAsync(orderId, userId);
            if (found.IsFailure || found.Value.Status is not (OrderStatus.Pending or OrderStatus.PaymentFailed)) return;
            var order = found.Value;

            StripeConfiguration.ApiKey = configuration["Stripe:SecretKey"];
            var intents = new PaymentIntentService();
            var intent = await intents.GetAsync(order.PaymentIntentId);
            if (intent.Status == "succeeded")
                await MarkPaidAsync(order, intent);   // already paid: the cancel will be refused
            else if (intent.Status is not ("canceled" or "processing"))
                await intents.CancelAsync(intent.Id);  // so it can't be paid after the order is cancelled
        }

        private async Task MarkPaidAsync(Order order, PaymentIntent intent)
        {
            // Paid in full for this order? (The amount was set by the server, this is a last check.)
            if (intent.AmountReceived < ToMinorUnits(order.GetTotal())) return;
            order.Status = OrderStatus.PaymentReceived;
            unitOfWork.GetRepository<Order, Guid>().Update(order);
            await unitOfWork.SaveChangesAsync();
        }
    }
}
