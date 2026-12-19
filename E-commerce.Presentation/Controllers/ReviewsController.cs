using E_commerce.ServicesAbstraction;
using E_commerce.Shared.DTOs.ProductDTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;

namespace E_commerce.Presentation.Controllers
{
    /// <summary>
    /// Reviews of a product. Reading is public; writing needs a customer who received the product.
    /// (Not part of ProductsController: that one is public as a whole, and [AllowAnonymous] would win over [Authorize].)
    /// </summary>
    [Route("api/products/{productId:int}/reviews")]
    public class ReviewsController(IReviewService reviewService, IOutputCacheStore cacheStore) : ApiBaseController
    {
        [AllowAnonymous]
        [HttpGet]
        public async Task<ActionResult<ProductReviewsDTO>> Get(int productId) =>
            HandleResult(await reviewService.GetReviewsAsync(productId, CurrentUserId));

        [HttpPut]
        public async Task<ActionResult<ReviewDTO>> Write(int productId, WriteReviewDTO dto)
        {
            var result = await reviewService.WriteReviewAsync(productId, RequiredUserId, dto);
            if (result.IsSuccess) await cacheStore.EvictByTagAsync("catalog", default); // the product's rating changed
            return HandleResult(result);
        }

        [HttpDelete]
        public async Task<IActionResult> Delete(int productId)
        {
            var result = await reviewService.DeleteMyReviewAsync(productId, RequiredUserId);
            if (result.IsSuccess) await cacheStore.EvictByTagAsync("catalog", default);
            return HandleResult(result);
        }
    }
}
