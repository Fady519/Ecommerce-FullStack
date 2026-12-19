using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Shared;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace E_commerce.Services.Specifications
{
    internal class ProductWithTypeAndBrandSpecifications : BaseSpecifications<Product , int>
    {

        public ProductWithTypeAndBrandSpecifications(int id, bool includeInactive = false)
            : base(P => P.ID == id && (includeInactive || P.IsActive))
        {
            AddInclude(P => P.ProductType);
            AddInclude(P => P.ProductBrand);
        }

        public ProductWithTypeAndBrandSpecifications(ProductQueryParams queryParams, bool includeInactive = false)
            : base(ProductSpecificationHelper.GetProductCriteria(queryParams, includeInactive))
        {
        
            AddInclude(P=>P.ProductType);
            AddInclude(P=>P.ProductBrand);

            switch(queryParams.Sort)
            {
                case ProductSortingOptions.NameAsc:
                    AddOrderBy(P => P.Name);
                    break;

                case ProductSortingOptions.NameDesc:
                    AddOrderByDescending(P => P.Name);
                    break;

                case ProductSortingOptions.PriceAsc:
                    AddOrderBy(P => P.Price);
                    break;

                case ProductSortingOptions.PriceDesc:
                    AddOrderByDescending(P => P.Price);
                    break;

                case ProductSortingOptions.Newest:
                    AddOrderByDescending(P => P.ID);
                    break;

                default:
                    AddOrderBy(P => P.ID);
                    break;
            }

            ApplyPagination(queryParams.PageSize, queryParams.PageIndex);


        }



    }
}
