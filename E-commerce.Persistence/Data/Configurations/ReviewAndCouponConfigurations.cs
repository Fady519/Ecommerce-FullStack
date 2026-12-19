using E_commerce.Domain.Entities.IdentityModule;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Domain.Entities.ProductModule;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace E_commerce.Persistence.Data.Configurations
{
    public class ProductReviewConfiguration : IEntityTypeConfiguration<ProductReview>
    {
        public void Configure(EntityTypeBuilder<ProductReview> builder)
        {
            builder.ToTable("ProductReviews", T => T.HasCheckConstraint("CK_ProductReviews_Rating", "[Rating] BETWEEN 1 AND 5"));
            builder.Property(X => X.AuthorName).HasMaxLength(100);
            builder.Property(X => X.Comment).HasMaxLength(1000);

            // One review per customer and product; also the index for "reviews of this product".
            builder.HasIndex(X => new { X.ProductId, X.UserId }).IsUnique();

            builder.HasOne(X => X.Product)
                .WithMany()
                .HasForeignKey(X => X.ProductId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(X => X.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }

    public class CouponConfiguration : IEntityTypeConfiguration<Coupon>
    {
        public void Configure(EntityTypeBuilder<Coupon> builder)
        {
            builder.ToTable("Coupons", T =>
            {
                // Exactly one kind of discount: a percentage or a fixed amount.
                T.HasCheckConstraint("CK_Coupons_OneKind", "([PercentOff] IS NULL AND [AmountOff] IS NOT NULL) OR ([PercentOff] IS NOT NULL AND [AmountOff] IS NULL)");
                T.HasCheckConstraint("CK_Coupons_Percent", "[PercentOff] IS NULL OR [PercentOff] BETWEEN 1 AND 90");
                T.HasCheckConstraint("CK_Coupons_Uses", "[Uses] >= 0 AND ([MaxUses] IS NULL OR [Uses] <= [MaxUses])");
            });
            builder.Property(X => X.Code).HasMaxLength(30);
            builder.Property(X => X.Description).HasMaxLength(200);
            builder.HasIndex(X => X.Code).IsUnique();
        }
    }
}
