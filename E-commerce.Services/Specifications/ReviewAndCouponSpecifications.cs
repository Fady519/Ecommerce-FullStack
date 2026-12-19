using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Domain.Entities.ProductModule;

namespace E_commerce.Services.Specifications
{
    /// <summary>Reviews of one product, newest first (or the one review of a customer).</summary>
    public class ProductReviewsSpecification : BaseSpecifications<ProductReview, int>
    {
        public ProductReviewsSpecification(int productId, string? userId = null)
            : base(R => R.ProductId == productId && (userId == null || R.UserId == userId))
        {
            AddOrderByDescending(R => R.CreatedAt);
        }
    }

    public class CouponByCodeSpecification : BaseSpecifications<Coupon, int>
    {
        public CouponByCodeSpecification(string code) : base(C => C.Code == code) { }
    }

    public class AllCouponsSpecification : BaseSpecifications<Coupon, int>
    {
        public AllCouponsSpecification() : base(C => true)
        {
            AddOrderByDescending(C => C.CreatedAt);
        }
    }
}
