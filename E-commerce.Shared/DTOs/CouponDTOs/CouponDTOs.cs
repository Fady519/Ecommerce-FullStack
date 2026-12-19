using System.ComponentModel.DataAnnotations;

namespace E_commerce.Shared.DTOs.CouponDTOs
{
    /// <summary>What the checkout shows after a code is applied.</summary>
    public record CouponPreviewDTO(string Code, string Description, decimal Subtotal, decimal Discount);

    /// <summary>A coupon as the admin console sees it.</summary>
    public record CouponDTO(int Id, string Code, string Description, int? PercentOff, decimal? AmountOff,
        decimal MinSubtotal, DateTimeOffset? ExpiresAt, int? MaxUses, int Uses, bool IsActive, DateTimeOffset CreatedAt);

    public record CreateCouponDTO(
        [Required, RegularExpression("^[A-Za-z0-9_-]{3,30}$", ErrorMessage = "3-30 letters, digits, - or _.")] string Code,
        [StringLength(200)] string? Description,
        [Range(1, 90)] int? PercentOff,
        [Range(1, 1_000_000)] decimal? AmountOff,
        [Range(0, 10_000_000)] decimal MinSubtotal,
        DateTimeOffset? ExpiresAt,
        [Range(1, 1_000_000)] int? MaxUses);

    public record UpdateCouponDTO(bool IsActive);
}
