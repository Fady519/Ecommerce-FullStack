using E_commerce.ServicesAbstraction;
using E_commerce.Shared;
using E_commerce.Shared.CommonResult;
using E_commerce.Shared.DTOs.ProductDTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.OutputCaching;
using System.Threading.Tasks;

namespace E_commerce.Presentation.Controllers.Admin
{
    [Route("api/admin/products")]
    [Authorize(Policy = AuthPolicies.AdminOnly)]
    public class AdminProductsController(IProductService productService, IOutputCacheStore cacheStore) : ApiBaseController
    {
        /// <summary>Every product, hidden ones included (the shop's own list only shows active products).</summary>
        [HttpGet]
        public async Task<ActionResult<PaginatedResult<ProductDTO>>> GetAll([FromQuery] ProductQueryParams queryParams)
            => Ok(await productService.GetAllProductsAsync(queryParams, includeInactive: true));

        [HttpPost]
        [RequestSizeLimit(3 * 1024 * 1024)]
        public async Task<ActionResult<ProductDTO>> Create([FromForm] ProductCreateDto productDto)
        {
            var result = await productService.CreateProductAsync(productDto);
            if (result.IsSuccess)
                await cacheStore.EvictByTagAsync("catalog", default);
            return HandleResult(result);
        }

        [HttpPut("{id}")]
        [RequestSizeLimit(3 * 1024 * 1024)]
        public async Task<ActionResult<ProductDTO>> Update(int id, [FromForm] ProductUpdateDto productDto)
        {
            var result = await productService.UpdateProductAsync(id, productDto);
            if (result.IsSuccess)
                await cacheStore.EvictByTagAsync("catalog", default);
            return HandleResult(result);
        }

        [HttpDelete("{id}")]
        public async Task<ActionResult<bool>> Delete(int id)
        {
            var result = await productService.DeleteProductAsync(id);
            if (result.IsSuccess)
                await cacheStore.EvictByTagAsync("catalog", default);
            return HandleResult(result);
        }
    }
}
