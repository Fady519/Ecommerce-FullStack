using E_commerce.Shared.CommonResult;
using E_commerce.Shared.DTOs.CouponDTOs;

namespace E_commerce.ServicesAbstraction
{
    public interface ICouponService
    {
        /// <summary>Checks a code against an order subtotal and says how much it takes off (nothing is reserved).</summary>
        Task<Result<CouponPreviewDTO>> PreviewAsync(string code, decimal subtotal);

        Task<IReadOnlyList<CouponDTO>> GetAllAsync();

        Task<Result<CouponDTO>> CreateAsync(CreateCouponDTO dto);

        Task<Result<CouponDTO>> SetActiveAsync(int id, bool isActive);

        /// <summary>Deletes a coupon nobody used yet; a used one can only be switched off (orders keep its code).</summary>
        Task<Result> DeleteAsync(int id);
    }
}
