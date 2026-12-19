using E_commerce.Domain.Contracts;
using E_commerce.Domain.Entities;
using E_commerce.Domain.Entities.OrderModule;
using E_commerce.Domain.Entities.ProductModule;
using E_commerce.Persistence.Data.DbContexts;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace E_commerce.Persistence.Repositories
{
    public class UnitOfWork(StoreDbContext dbContext) : IUnitOfWork
    {
        private readonly Dictionary<Type, object> _repositories = [];

        public IGenericRepository<TEntity, TKey> GetRepository<TEntity, TKey>() where TEntity : BaseEntity<TKey>
        {
            var entityType = typeof(TEntity);
            if (_repositories.TryGetValue(entityType, out object? repository))
                return (IGenericRepository<TEntity, TKey>)repository;

            var newRepo = new GenericRepository<TEntity, TKey>(dbContext);
            _repositories[entityType] = newRepo;
            return newRepo;
        }

        public async Task<int> SaveChangesAsync() => await dbContext.SaveChangesAsync();

        public async Task<IUnitOfWorkTransaction> BeginTransactionAsync() =>
            new Transaction(await dbContext.Database.BeginTransactionAsync());

        public async Task<bool> TryReserveStockAsync(int productId, int quantity)
        {
            if (quantity <= 0) return false;
            var updated = await dbContext.Products
                .Where(p => p.ID == productId && p.Stock >= quantity)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock - quantity));
            return updated == 1;
        }

        public async Task ReleaseStockAsync(int productId, int quantity)
        {
            if (quantity <= 0) return;
            await dbContext.Products
                .Where(p => p.ID == productId)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Stock, p => p.Stock + quantity));
        }

        public async Task<bool> TryUseCouponAsync(int couponId)
        {
            var changed = await dbContext.Coupons
                .Where(c => c.ID == couponId && c.IsActive && (c.MaxUses == null || c.Uses < c.MaxUses))
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.Uses, c => c.Uses + 1));
            return changed == 1;
        }

        public async Task ReleaseCouponAsync(string code)
        {
            await dbContext.Coupons
                .Where(c => c.Code == code && c.Uses > 0)
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.Uses, c => c.Uses - 1));
        }

        public Task<bool> HasReceivedProductAsync(string userId, int productId) =>
            dbContext.Orders.AnyAsync(o => o.UserId == userId
                && o.Status == OrderStatus.Delivered
                && o.Items.Any(i => i.Product.ProductId == productId));

        public async Task RefreshRatingAsync(int productId)
        {
            var reviews = dbContext.ProductReviews.Where(r => r.ProductId == productId);
            var count = await reviews.CountAsync();
            var average = count == 0 ? 0m : Math.Round((decimal)await reviews.AverageAsync(r => r.Rating), 2);
            await dbContext.Products
                .Where(p => p.ID == productId)
                .ExecuteUpdateAsync(s => s
                    .SetProperty(p => p.RatingCount, count)
                    .SetProperty(p => p.RatingAverage, average));
        }

        public async Task<ActiveCatalogSummary> GetActiveCatalogSummaryAsync()
        {
            var active = dbContext.Products.AsNoTracking().Where(p => p.IsActive);
            var count = await active.CountAsync();
            var brandIds = await active.Select(p => p.BrandId).Distinct().ToListAsync();
            var typeIds = await active.Select(p => p.TypeId).Distinct().ToListAsync();
            return new ActiveCatalogSummary(count, brandIds, typeIds);
        }

        private sealed class Transaction(IDbContextTransaction inner) : IUnitOfWorkTransaction
        {
            public Task CommitAsync() => inner.CommitAsync();
            public ValueTask DisposeAsync() => inner.DisposeAsync();
        }
    }
}
