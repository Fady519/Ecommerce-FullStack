using Microsoft.AspNetCore.RateLimiting;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.BasketDTOs;
using E_commerce.Shared.DTOs.OrderDTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.Presentation.Controllers
{
    public class PaymentController : ApiBaseController
    {
        private readonly IPaymentService paymentService;

        public PaymentController(IPaymentService paymentService)
        {
            this.paymentService = paymentService;
        }

        [Authorize]
        [HttpPost("{basketId}")]
        [EnableRateLimiting(AuthPolicies.CheckoutRateLimit)]
        public async Task<ActionResult<BasketDTO>> CreateOrUpdatePaymentIntent(string BasketId, [FromQuery] string? couponCode = null)
        {
            var Basket = await paymentService.CreateOrUpdatePaymentIntentAsync(BasketId, RequiredUserId, couponCode);
            return Ok(Basket);
        }

        /// <summary>The publishable key for Stripe's card form (public by design) and whether payments are in test mode.</summary>
        [AllowAnonymous]
        [HttpGet("config")]
        public ActionResult<PaymentConfigDTO> GetConfig() => Ok(paymentService.GetConfig());

        /// <summary>Client secret to pay one of my unpaid card orders.</summary>
        [Authorize]
        [HttpGet("orders/{orderId:guid}")]
        [EnableRateLimiting(AuthPolicies.CheckoutRateLimit)]
        public async Task<ActionResult<OrderPaymentDTO>> GetOrderPayment(Guid orderId) =>
            HandleResult(await paymentService.GetOrderPaymentAsync(orderId, RequiredUserId));

        /// <summary>After Stripe's form says "paid": the server asks Stripe itself before marking the order paid.</summary>
        [Authorize]
        [HttpPost("orders/{orderId:guid}/confirm")]
        public async Task<ActionResult<OrderToReturnDTO>> ConfirmOrderPayment(Guid orderId) =>
            HandleResult(await paymentService.ConfirmOrderPaymentAsync(orderId, RequiredUserId));

        /// <summary>Called by Stripe, not by a user: trusted only through the Stripe-Signature check.</summary>
        [AllowAnonymous]
        [HttpPost("webhook")]
        public async Task<IActionResult> StripeWebhook()
        {
            var json = await new System.IO.StreamReader(HttpContext.Request.Body).ReadToEndAsync();
            var signature = Request.Headers["Stripe-Signature"];

            if (string.IsNullOrEmpty(signature))
                return BadRequest();

            var success = await paymentService.ProcessWebhookAsync(json, signature!);
            if (!success)
                return BadRequest();

            return Ok();
        }
    }
}
