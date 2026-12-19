using E_commerce.Shared.CommonResult;
using E_commerce.Shared.DTOs.BasketDTOs;
using E_commerce.Shared.DTOs.OrderDTOs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.ServicesAbstraction
{
    public interface IPaymentService
    {

        /// <summary><paramref name="userId"/> = the caller from the token; a basket owned by someone else is a 404.</summary>
        /// <param name="couponCode">The code the customer applied at checkout, so the amount matches the order.</param>
        Task<BasketDTO> CreateOrUpdatePaymentIntentAsync(string BasketId, string userId, string? couponCode = null);

        /// <summary>Updates order status based on Stripe payment intent webhooks. Returns false if signature is invalid.</summary>
        Task<bool> ProcessWebhookAsync(string json, string signature);

        PaymentConfigDTO GetConfig();

        /// <summary>The client secret to pay one of the customer's unpaid card orders (amount checked against the order).</summary>
        Task<Result<OrderPaymentDTO>> GetOrderPaymentAsync(Guid orderId, string userId);

        /// <summary>Asks Stripe how the payment went and updates the order (never trusts the browser).</summary>
        Task<Result<OrderToReturnDTO>> ConfirmOrderPaymentAsync(Guid orderId, string userId);

        /// <summary>Before a card order is cancelled: picks up a payment that already went through, or cancels the intent.</summary>
        Task PrepareCancelAsync(Guid orderId, string userId);
    }
}
