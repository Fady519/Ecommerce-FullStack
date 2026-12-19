using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Shared;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.Services.Specifications
{
    internal static class ProductSpecificationHelper
    {

        /// <param name="includeInactive">true only for the admin console; shoppers never see hidden products.</param>
        public static Expression<Func<Product , bool>> GetProductCriteria(ProductQueryParams queryParams, bool includeInactive = false)
        {
            var search = queryParams.Search?.Trim();
            // No ToLower(): the database collation already ignores case, and ToLower() would stop SQL Server using the index.
            return P => (includeInactive || P.IsActive)
            && (!queryParams.BrandId.HasValue || P.BrandId == queryParams.BrandId.Value)
            && (!queryParams.TypeId.HasValue || P.TypeId == queryParams.TypeId.Value)
            && (string.IsNullOrEmpty(search) || P.Name.Contains(search) || P.ProductBrand.Name.Contains(search));
        }

    }
}
