using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.CouponDTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;

namespace E_commerce.Presentation.Controllers.Admin
{
    [Route("api/admin/coupons")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    public class AdminCouponsController(ICouponService couponService) : ApiBaseController
    {
        [HttpGet]
        public async Task<ActionResult<IReadOnlyList<CouponDTO>>> GetAll() => Ok(await couponService.GetAllAsync());

        [HttpPost]
        public async Task<ActionResult<CouponDTO>> Create(CreateCouponDTO dto) => HandleResult(await couponService.CreateAsync(dto));

        [HttpPatch("{id:int}")]
        public async Task<ActionResult<CouponDTO>> SetActive(int id, UpdateCouponDTO dto) =>
            HandleResult(await couponService.SetActiveAsync(id, dto.IsActive));

        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id) => HandleResult(await couponService.DeleteAsync(id));
    }

    [Route("api/admin/reviews")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    public class AdminReviewsController(IReviewService reviewService, IOutputCacheStore cacheStore) : ApiBaseController
    {
        /// <summary>Removes any review (spam, abuse).</summary>
        [HttpDelete("{id:int}")]
        public async Task<IActionResult> Delete(int id)
        {
            var result = await reviewService.DeleteReviewAsync(id);
            if (result.IsSuccess) await cacheStore.EvictByTagAsync("catalog", default);
            return HandleResult(result);
        }
    }
}
