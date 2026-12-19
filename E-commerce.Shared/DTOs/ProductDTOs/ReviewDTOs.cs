using System.ComponentModel.DataAnnotations;

namespace E_commerce.Shared.DTOs.ProductDTOs
{
    public record ReviewDTO(int Id, string AuthorName, int Rating, string Comment, DateTimeOffset CreatedAt, bool IsMine);

    /// <param name="CanReview">The signed-in customer received this product, so they may write (or edit) a review.</param>
    public record ProductReviewsDTO(decimal Average, int Count, IReadOnlyList<ReviewDTO> Items, bool CanReview, ReviewDTO? MyReview);

    public record WriteReviewDTO(
        [Range(1, 5)] int Rating,
        [StringLength(1000)] string? Comment);
}
