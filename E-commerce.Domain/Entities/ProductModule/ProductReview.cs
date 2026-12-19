namespace E_commerce.Domain.Entities.ProductModule
{
    /// <summary>
    /// A customer's review of a product. Only someone who received the product (a delivered order) can write one,
    /// and each customer has at most one review per product (writing again edits it).
    /// </summary>
    public class ProductReview : BaseEntity<int>
    {
        public int ProductId { get; set; }
        public Product Product { get; set; } = default!;

        public string UserId { get; set; } = default!;

        /// <summary>The name shown with the review (the customer's display name when it was written).</summary>
        public string AuthorName { get; set; } = default!;

        /// <summary>1 to 5 stars.</summary>
        public int Rating { get; set; }

        public string Comment { get; set; } = "";

        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

        public DateTimeOffset? UpdatedAt { get; set; }
    }
}
