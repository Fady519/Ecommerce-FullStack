using E_commerce.Shared.CommonResult;
using E_commerce.Shared.DTOs.ProductDTOs;

namespace E_commerce.ServicesAbstraction
{
    public interface IReviewService
    {
        /// <param name="userId">The signed-in customer, or null for a visitor.</param>
        Task<Result<ProductReviewsDTO>> GetReviewsAsync(int productId, string? userId);

        /// <summary>Writes the customer's review of a product they received, or edits it.</summary>
        Task<Result<ReviewDTO>> WriteReviewAsync(int productId, string userId, WriteReviewDTO dto);

        Task<Result> DeleteMyReviewAsync(int productId, string userId);

        /// <summary>The admin removes any review.</summary>
        Task<Result> DeleteReviewAsync(int reviewId);
    }
}
