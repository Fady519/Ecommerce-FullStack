using E_commerce.Shared.DTOs.BasketDTOs;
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
    }
}
