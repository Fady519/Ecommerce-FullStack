namespace E_commerce.Domain.Entities.OrderModule
{
    /// <summary>
    /// A discount code. It takes either a percentage or a fixed amount off the items (never the delivery),
    /// and can have a minimum order, an end date and a limited number of uses.
    /// </summary>
    public class Coupon : BaseEntity<int>
    {
        /// <summary>Stored in upper case; customers can type it in any case.</summary>
        public string Code { get; set; } = default!;

        public string Description { get; set; } = "";

        /// <summary>1-90 % off the items, or null when the coupon is a fixed amount.</summary>
        public int? PercentOff { get; set; }

        /// <summary>Fixed amount (EGP) off the items, or null when the coupon is a percentage.</summary>
        public decimal? AmountOff { get; set; }

        /// <summary>The items must cost at least this much (0 = no minimum).</summary>
        public decimal MinSubtotal { get; set; }

        public DateTimeOffset? ExpiresAt { get; set; }

        /// <summary>How many orders can use it in total (null = no limit).</summary>
        public int? MaxUses { get; set; }

        /// <summary>Orders that used it. Changed atomically, so the limit can't be passed by two orders at once.</summary>
        public int Uses { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;

        /// <summary>The discount for this subtotal (never more than the subtotal itself).</summary>
        public decimal DiscountFor(decimal subtotal)
        {
            var discount = PercentOff is int percent
                ? Math.Round(subtotal * percent / 100m, 2, MidpointRounding.AwayFromZero)
                : AmountOff ?? 0;
            return Math.Min(discount, subtotal);
        }
    }
}
