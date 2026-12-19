using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.CouponDTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace E_commerce.Presentation.Controllers
{
    /// <summary>Checks a discount code at checkout. Signed-in customers only, and rate limited so codes can't be guessed.</summary>
    [Route("api/coupons")]
    public class CouponsController(ICouponService couponService) : ApiBaseController
    {
        [HttpGet("{code}")]
        [EnableRateLimiting(AuthPolicies.CheckoutRateLimit)]
        public async Task<ActionResult<CouponPreviewDTO>> Preview(string code, [FromQuery] decimal subtotal) =>
            HandleResult(await couponService.PreviewAsync(code, Math.Max(0, subtotal)));
    }
}
