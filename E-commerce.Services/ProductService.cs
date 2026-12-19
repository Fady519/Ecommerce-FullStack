using E_commerce.Services.Mapping;
using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Services.Exceptions;
using E_commerce.Services.Specifications;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared;
using E_commerce.Shared.DTOs.ProductDTOs;
using E_commerce.Shared.CommonResult;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace E_commerce.Services
{
    public class ProductService : IProductService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IPictureUrlBuilder _pictures;
        private readonly IImageService _imageService;

        public ProductService(IUnitOfWork unitOfWork, IPictureUrlBuilder pictures, IImageService imageService) 
        {
            _unitOfWork = unitOfWork;
            _pictures = pictures;
            _imageService = imageService;
        }

        public async Task<IEnumerable<BrandDTO>> GetAllBrandsAsync(bool inUseOnly = false)
        {
            var Brands = await _unitOfWork.GetRepository<ProductBrand, int>().GetAllAsync();
            if (inUseOnly)
            {
                var inUse = (await _unitOfWork.GetActiveCatalogSummaryAsync()).BrandIds.ToHashSet();
                Brands = Brands.Where(b => inUse.Contains(b.ID));
            }
            return Brands.OrderBy(b => b.Name).Select(b => b.ToDto()).ToList();
        }

        public async Task<CatalogStatsDTO> GetCatalogStatsAsync()
        {
            var summary = await _unitOfWork.GetActiveCatalogSummaryAsync();
            return new CatalogStatsDTO(summary.ProductCount, summary.TypeIds.Count, summary.BrandIds.Count);
        }

        public async Task<PaginatedResult<ProductDTO>> GetAllProductsAsync(ProductQueryParams queryParams, bool includeInactive = false)
        {
            var Spec = new ProductWithTypeAndBrandSpecifications(queryParams, includeInactive);
            var Products = await _unitOfWork.GetRepository<Product, int>().GetAllAsync(Spec);
            var DataToReturn = Products.Select(p => p.ToDto(_pictures)).ToList();
            var CountSpec = new ProductCountSpecification(queryParams, includeInactive);
            var CountOfAllProducts = await _unitOfWork.GetRepository<Product, int>().CountAsync(CountSpec);
            return new PaginatedResult<ProductDTO>(queryParams.PageIndex, queryParams.PageSize, CountOfAllProducts, DataToReturn);
        }

        public async Task<IEnumerable<TypeDTO>> GetAllTypesAsync(bool inUseOnly = false)
        {
            var types = await _unitOfWork.GetRepository<ProductType, int>().GetAllAsync();
            if (inUseOnly)
            {
                var inUse = (await _unitOfWork.GetActiveCatalogSummaryAsync()).TypeIds.ToHashSet();
                types = types.Where(t => inUse.Contains(t.ID));
            }
            // Categories keep the order they were created in (the seed lists them as a shop menu would).
            return types.OrderBy(t => t.ID).Select(t => t.ToDto()).ToList();
        }

        public async Task<Result<ProductDTO>> GetProductByIdAsync(int id, bool includeInactive = false)
        {
            var Spec = new ProductWithTypeAndBrandSpecifications(id, includeInactive);
            var Product = await _unitOfWork.GetRepository<Product, int>().GetById(Spec);
            if (Product == null)
                return Errors.NotFound("Product.NotFound" , $"Product With id {id} is Not Found");
            return Product.ToDto(_pictures);
        }

        public async Task<Result<ProductDTO>> CreateProductAsync(ProductCreateDto productDto)
        {
            if (productDto.BrandId <= 0 || await _unitOfWork.GetRepository<ProductBrand, int>().GetById(productDto.BrandId) is null)
                return Errors.Validation("Product.InvalidBrand", "The selected Brand does not exist. Please select a valid brand.");

            if (productDto.TypeId <= 0 || await _unitOfWork.GetRepository<ProductType, int>().GetById(productDto.TypeId) is null)
                return Errors.Validation("Product.InvalidType", "The selected Category / Type does not exist. Please select a valid category.");

            if (!IsSafePictureUrl(productDto.PictureUrl))
                return Errors.Validation("Product.InvalidPictureUrl", "The picture must be a site path (images/...) or an https:// address.");

            string pictureUrl = !string.IsNullOrWhiteSpace(productDto.PictureUrl) ? productDto.PictureUrl : "images/products/placeholder.png";
            if (productDto.Image != null)
                pictureUrl = await _imageService.SaveImageAsync(productDto.Image, "products");

            var product = new Product
            {
                Name = productDto.Name,
                Description = productDto.Description,
                Price = productDto.Price,
                Stock = productDto.Stock,
                BrandId = productDto.BrandId,
                TypeId = productDto.TypeId,
                IsActive = productDto.IsActive,
                PictureUrl = pictureUrl
            };

            await _unitOfWork.GetRepository<Product, int>().AddAsync(product);
            await _unitOfWork.SaveChangesAsync();
            return await GetProductByIdAsync(product.ID);
        }

        public async Task<Result<ProductDTO>> UpdateProductAsync(int id, ProductUpdateDto productDto)
        {
            var product = await _unitOfWork.GetRepository<Product, int>().GetById(id);
            if (product == null)
                return Errors.NotFound("Product.NotFound", $"Product With id {id} is Not Found");

            if (productDto.BrandId <= 0 || await _unitOfWork.GetRepository<ProductBrand, int>().GetById(productDto.BrandId) is null)
                return Errors.Validation("Product.InvalidBrand", "The selected Brand does not exist. Please select a valid brand.");

            if (productDto.TypeId <= 0 || await _unitOfWork.GetRepository<ProductType, int>().GetById(productDto.TypeId) is null)
                return Errors.Validation("Product.InvalidType", "The selected Category / Type does not exist. Please select a valid category.");

            if (!IsSafePictureUrl(productDto.PictureUrl))
                return Errors.Validation("Product.InvalidPictureUrl", "The picture must be a site path (images/...) or an https:// address.");

            string? replacedPictureUrl = null;
            if (productDto.Image != null)
            {
                replacedPictureUrl = product.PictureUrl;
                product.PictureUrl = await _imageService.SaveImageAsync(productDto.Image, "products");
            }
            else if (!string.IsNullOrWhiteSpace(productDto.PictureUrl))
            {
                product.PictureUrl = productDto.PictureUrl;
            }

            product.Name = productDto.Name;
            product.Description = productDto.Description;
            product.Price = productDto.Price;
            product.Stock = productDto.Stock;
            product.BrandId = productDto.BrandId;
            product.TypeId = productDto.TypeId;
            product.IsActive = productDto.IsActive;

            _unitOfWork.GetRepository<Product, int>().Update(product);
            await _unitOfWork.SaveChangesAsync();

            // Same rule as delete: the old file goes only if it was an upload and nobody else uses it.
            if (!string.IsNullOrEmpty(replacedPictureUrl))
                await DeleteImageIfUnusedAsync(replacedPictureUrl, product.ID);
            return await GetProductByIdAsync(product.ID);
        }

        public async Task<Result<bool>> DeleteProductAsync(int id)
        {
            var product = await _unitOfWork.GetRepository<Product, int>().GetById(id);
            if (product == null)
                return Errors.NotFound("Product.NotFound", $"Product With id {id} is Not Found");

            _unitOfWork.GetRepository<Product, int>().Remove(product);
            await _unitOfWork.SaveChangesAsync();

            // The file goes only after the row is really gone.
            if (!string.IsNullOrEmpty(product.PictureUrl))
                await DeleteImageIfUnusedAsync(product.PictureUrl, product.ID);
            return true;
        }

        /// <summary>
        /// Removes an uploaded picture file once no other product uses it.
        /// ImageService itself refuses to touch seed pictures or anything it did not upload.
        /// </summary>
        /// <summary>
        /// A picture typed in by the admin is shown in every shopper's browser, so only two forms are allowed:
        /// a path inside the site ("images/products/x.png", no "..") or an https:// address. No javascript:, data: or http:.
        /// </summary>
        internal static bool IsSafePictureUrl(string? url)
        {
            if (string.IsNullOrWhiteSpace(url)) return true;
            if (Uri.TryCreate(url, UriKind.Absolute, out var absolute))
                return absolute.Scheme == Uri.UriSchemeHttps;
            return !url.Contains("..") && !url.StartsWith('/') && !url.Contains('\\')
                && url.All(ch => char.IsAsciiLetterOrDigit(ch) || ch is '/' or '-' or '_' or '.');
        }

        private async Task DeleteImageIfUnusedAsync(string pictureUrl, int productId)
        {
            var usedElsewhere = await _unitOfWork.GetRepository<Product, int>()
                .CountAsync(new ProductsWithPictureSpecification(pictureUrl, productId)) > 0;
            if (!usedElsewhere)
                _imageService.DeleteImage(pictureUrl);
        }

        public async Task<Result<BrandDTO>> CreateBrandAsync(string name)
        {
            var brand = new ProductBrand { Name = name };
            await _unitOfWork.GetRepository<ProductBrand, int>().AddAsync(brand);
            await _unitOfWork.SaveChangesAsync();
            return brand.ToDto();
        }

        public async Task<Result<BrandDTO>> UpdateBrandAsync(int id, string name)
        {
            var brand = await _unitOfWork.GetRepository<ProductBrand, int>().GetById(id);
            if (brand == null)
                return Errors.NotFound("Brand.NotFound", $"Brand With id {id} is Not Found");

            brand.Name = name;
            _unitOfWork.GetRepository<ProductBrand, int>().Update(brand);
            await _unitOfWork.SaveChangesAsync();
            return brand.ToDto();
        }

        public async Task<Result<bool>> DeleteBrandAsync(int id)
        {
            var brand = await _unitOfWork.GetRepository<ProductBrand, int>().GetById(id);
            if (brand == null)
                return Errors.NotFound("Brand.NotFound", $"Brand With id {id} is Not Found");

            _unitOfWork.GetRepository<ProductBrand, int>().Remove(brand);
            await _unitOfWork.SaveChangesAsync();
            return true;
        }

        public async Task<Result<TypeDTO>> CreateTypeAsync(string name)
        {
            var type = new ProductType { Name = name };
            await _unitOfWork.GetRepository<ProductType, int>().AddAsync(type);
            await _unitOfWork.SaveChangesAsync();
            return type.ToDto();
        }

        public async Task<Result<TypeDTO>> UpdateTypeAsync(int id, string name)
        {
            var type = await _unitOfWork.GetRepository<ProductType, int>().GetById(id);
            if (type == null)
                return Errors.NotFound("Type.NotFound", $"Type With id {id} is Not Found");

            type.Name = name;
            _unitOfWork.GetRepository<ProductType, int>().Update(type);
            await _unitOfWork.SaveChangesAsync();
            return type.ToDto();
        }

        public async Task<Result<bool>> DeleteTypeAsync(int id)
        {
            var type = await _unitOfWork.GetRepository<ProductType, int>().GetById(id);
            if (type == null)
                return Errors.NotFound("Type.NotFound", $"Type With id {id} is Not Found");

            _unitOfWork.GetRepository<ProductType, int>().Remove(type);
            await _unitOfWork.SaveChangesAsync();
            return true;
        }
    }
}
