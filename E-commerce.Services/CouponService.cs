using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Services.Specifications;
using E_commerce.ServicesAbstraction;
using E_commerce.Shared.CommonResult;
using E_commerce.Shared.DTOs.CouponDTOs;

namespace E_commerce.Services
{
    public class CouponService(IUnitOfWork unitOfWork) : ICouponService
    {
        public static string Normalize(string code) => code.Trim().ToUpperInvariant();

        /// <summary>Finds a coupon and checks it can be used for this subtotal right now (used by checkout and orders).</summary>
        public static async Task<Result<Coupon>> FindUsableAsync(IUnitOfWork unitOfWork, string code, decimal subtotal)
        {
            var coupon = await unitOfWork.GetRepository<Coupon, int>().GetById(new CouponByCodeSpecification(Normalize(code)));
            if (coupon is null || !coupon.IsActive)
                return Errors.NotFound("Coupon.NotFound", "This code doesn't exist or is no longer active.");
            if (coupon.ExpiresAt is DateTimeOffset end && end <= DateTimeOffset.UtcNow)
                return Errors.Validation("Coupon.Expired", "This code has expired.");
            if (coupon.MaxUses is int max && coupon.Uses >= max)
                return Errors.Validation("Coupon.UsedUp", "This code has been used the maximum number of times.");
            if (subtotal < coupon.MinSubtotal)
                return Errors.Validation("Coupon.MinSubtotal", $"This code needs items worth at least EGP {coupon.MinSubtotal:0.##}.");
            return coupon;
        }

        public async Task<Result<CouponPreviewDTO>> PreviewAsync(string code, decimal subtotal)
        {
            var found = await FindUsableAsync(unitOfWork, code, subtotal);
            if (found.IsFailure) return found.Errors.ToList();
            var coupon = found.Value;
            return new CouponPreviewDTO(coupon.Code, coupon.Description, subtotal, coupon.DiscountFor(subtotal));
        }

        public async Task<IReadOnlyList<CouponDTO>> GetAllAsync()
        {
            var coupons = await unitOfWork.GetRepository<Coupon, int>().GetAllAsync(new AllCouponsSpecification());
            return coupons.Select(ToDto).ToList();
        }

        public async Task<Result<CouponDTO>> CreateAsync(CreateCouponDTO dto)
        {
            if ((dto.PercentOff is null) == (dto.AmountOff is null))
                return Errors.Validation("Coupon.Kind", "Give either a percentage or a fixed amount, not both.");
            if (dto.ExpiresAt is DateTimeOffset end && end <= DateTimeOffset.UtcNow)
                return Errors.Validation("Coupon.ExpiresAt", "The end date must be in the future.");

            var code = Normalize(dto.Code);
            var repo = unitOfWork.GetRepository<Coupon, int>();
            if (await repo.GetById(new CouponByCodeSpecification(code)) is not null)
                return Errors.Conflict("Coupon.Duplicate", $"A coupon with the code {code} already exists.");

            var coupon = new Coupon
            {
                Code = code,
                Description = dto.Description?.Trim() ?? "",
                PercentOff = dto.PercentOff,
                AmountOff = dto.AmountOff,
                MinSubtotal = dto.MinSubtotal,
                ExpiresAt = dto.ExpiresAt,
                MaxUses = dto.MaxUses,
            };
            await repo.AddAsync(coupon);
            await unitOfWork.SaveChangesAsync();
            return ToDto(coupon);
        }

        public async Task<Result<CouponDTO>> SetActiveAsync(int id, bool isActive)
        {
            var repo = unitOfWork.GetRepository<Coupon, int>();
            var coupon = await repo.GetById(id);
            if (coupon is null) return Errors.NotFound("Coupon.NotFound", "Coupon not found.");
            coupon.IsActive = isActive;
            repo.Update(coupon);
            await unitOfWork.SaveChangesAsync();
            return ToDto(coupon);
        }

        public async Task<Result> DeleteAsync(int id)
        {
            var repo = unitOfWork.GetRepository<Coupon, int>();
            var coupon = await repo.GetById(id);
            if (coupon is null) return Result.Fail(Errors.NotFound("Coupon.NotFound", "Coupon not found."));
            if (coupon.Uses > 0)
                return Result.Fail(Errors.Conflict("Coupon.InUse", "Orders already used this code; switch it off instead."));
            repo.Remove(coupon);
            await unitOfWork.SaveChangesAsync();
            return Result.Ok();
        }

        private static CouponDTO ToDto(Coupon c) => new(c.ID, c.Code, c.Description, c.PercentOff, c.AmountOff,
            c.MinSubtotal, c.ExpiresAt, c.MaxUses, c.Uses, c.IsActive, c.CreatedAt);
    }
}
