using E_commerce.Shared;
using E_commerce.Shared.DTOs.ProductDTOs;
using E_commerce.Shared.CommonResult;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.ServicesAbstraction
{
    public interface IProductService
    {


        /// <param name="includeInactive">true only for the admin console.</param>
        Task<PaginatedResult<ProductDTO>> GetAllProductsAsync(ProductQueryParams queryParams, bool includeInactive = false);

        Task<Result<ProductDTO>> GetProductByIdAsync(int id, bool includeInactive = false);

        Task<CatalogStatsDTO> GetCatalogStatsAsync();

        Task<Result<ProductDTO>> CreateProductAsync(ProductCreateDto productDto);
        Task<Result<ProductDTO>> UpdateProductAsync(int id, ProductUpdateDto productDto);
        Task<Result<bool>> DeleteProductAsync(int id);

        /// <param name="inUseOnly">true for shoppers: only brands that have products on sale.</param>
        Task<IEnumerable<BrandDTO>> GetAllBrandsAsync(bool inUseOnly = false);
        Task<Result<BrandDTO>> CreateBrandAsync(string name);
        Task<Result<BrandDTO>> UpdateBrandAsync(int id, string name);
        Task<Result<bool>> DeleteBrandAsync(int id);

        /// <param name="inUseOnly">true for shoppers: only categories that have products on sale.</param>
        Task<IEnumerable<TypeDTO>> GetAllTypesAsync(bool inUseOnly = false);
        Task<Result<TypeDTO>> CreateTypeAsync(string name);
        Task<Result<TypeDTO>> UpdateTypeAsync(int id, string name);
        Task<Result<bool>> DeleteTypeAsync(int id);
    }
}
