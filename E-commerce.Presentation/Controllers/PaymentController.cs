using Microsoft.AspNetCore.RateLimiting;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.BasketDTOs;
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
