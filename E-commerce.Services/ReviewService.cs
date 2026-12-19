using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities.IdentityModule;
using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Services.Specifications;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.CommonResult;
using E_commerce.Shared.DTOs.ProductDTOs;
using Microsoft.AspNetCore.Identity;

namespace E_commerce.Services
{
    /// <summary>
    /// Product reviews. Only customers who received the product (a delivered order) can review it, once
    /// (writing again edits the review). The product keeps its average and count up to date for the catalog.
    /// </summary>
    public class ReviewService(IUnitOfWork unitOfWork, UserManager<ApplicationUser> userManager) : IReviewService
    {
        private const int ShownReviews = 50;

        public async Task<Result<ProductReviewsDTO>> GetReviewsAsync(int productId, string? userId)
        {
            var product = await unitOfWork.GetRepository<Product, int>().GetById(productId);
            if (product is null || !product.IsActive)
                return Errors.NotFound("Product.NotFound", "Product not found.");

            var reviews = (await unitOfWork.GetRepository<ProductReview, int>()
                .GetAllAsync(new ProductReviewsSpecification(productId))).ToList();

            var items = reviews.Take(ShownReviews).Select(r => ToDto(r, userId)).ToList();
            var mine = userId is null ? null : reviews.FirstOrDefault(r => r.UserId == userId);
            var canReview = userId is not null && await unitOfWork.HasReceivedProductAsync(userId, productId);

            return new ProductReviewsDTO(product.RatingAverage, product.RatingCount, items, canReview,
                mine is null ? null : ToDto(mine, userId));
        }

        public async Task<Result<ReviewDTO>> WriteReviewAsync(int productId, string userId, WriteReviewDTO dto)
        {
            var product = await unitOfWork.GetRepository<Product, int>().GetById(productId);
            if (product is null || !product.IsActive)
                return Errors.NotFound("Product.NotFound", "Product not found.");
            if (!await unitOfWork.HasReceivedProductAsync(userId, productId))
                return Errors.Forbidden("Review.NotPurchased", "You can review a product once it has been delivered to you.");

            var repo = unitOfWork.GetRepository<ProductReview, int>();
            var review = await repo.GetById(new ProductReviewsSpecification(productId, userId));
            var comment = (dto.Comment ?? "").Trim();
            if (review is null)
            {
                var user = await userManager.FindByIdAsync(userId);
                review = new ProductReview
                {
                    ProductId = productId,
                    UserId = userId,
                    AuthorName = ShortName(user?.DisplayName),
                    Rating = dto.Rating,
                    Comment = comment,
                };
                await repo.AddAsync(review);
            }
            else
            {
                review.Rating = dto.Rating;
                review.Comment = comment;
                review.UpdatedAt = DateTimeOffset.UtcNow;
                repo.Update(review);
            }
            await unitOfWork.SaveChangesAsync();
            await unitOfWork.RefreshRatingAsync(productId);
            return ToDto(review, userId);
        }

        public async Task<Result> DeleteMyReviewAsync(int productId, string userId)
        {
            var repo = unitOfWork.GetRepository<ProductReview, int>();
            var review = await repo.GetById(new ProductReviewsSpecification(productId, userId));
            if (review is null) return Result.Fail(Errors.NotFound("Review.NotFound", "You haven't reviewed this product."));
            repo.Remove(review);
            await unitOfWork.SaveChangesAsync();
            await unitOfWork.RefreshRatingAsync(productId);
            return Result.Ok();
        }

        public async Task<Result> DeleteReviewAsync(int reviewId)
        {
            var repo = unitOfWork.GetRepository<ProductReview, int>();
            var review = await repo.GetById(reviewId);
            if (review is null) return Result.Fail(Errors.NotFound("Review.NotFound", "Review not found."));
            repo.Remove(review);
            await unitOfWork.SaveChangesAsync();
            await unitOfWork.RefreshRatingAsync(review.ProductId);
            return Result.Ok();
        }

        /// <summary>"Sara Ahmed" → "Sara A." so reviews don't publish full names.</summary>
        private static string ShortName(string? displayName)
        {
            var parts = (displayName ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
            if (parts.Length == 0) return "Customer";
            return parts.Length == 1 ? parts[0] : $"{parts[0]} {char.ToUpperInvariant(parts[^1][0])}.";
        }

        private static ReviewDTO ToDto(ProductReview r, string? userId) =>
            new(r.ID, r.AuthorName, r.Rating, r.Comment, r.CreatedAt, r.UserId == userId);
    }
}
