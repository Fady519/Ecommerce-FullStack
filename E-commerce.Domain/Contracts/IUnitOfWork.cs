using E_commerce.Domain.Entities;

namespace E_commerce.Domain.Contracts
{
    public interface IUnitOfWork
    {
        Task<int> SaveChangesAsync();

        IGenericRepository<TEntity, TKey> GetRepository<TEntity, TKey>() where TEntity : BaseEntity<TKey>;

        /// <summary>Starts a database transaction; dispose it without <see cref="IUnitOfWorkTransaction.CommitAsync"/> to roll back.</summary>
        Task<IUnitOfWorkTransaction> BeginTransactionAsync();

        /// <summary>
        /// Takes <paramref name="quantity"/> pieces off a product's stock in ONE SQL statement
        /// (<c>UPDATE ... SET Stock = Stock - @q WHERE Id = @id AND Stock &gt;= @q</c>).
        /// Two checkouts at the same moment can't both take the last piece: the second one updates 0 rows.
        /// </summary>
        /// <returns>false when there isn't enough stock left.</returns>
        Task<bool> TryReserveStockAsync(int productId, int quantity);

        /// <summary>Puts pieces back (cancelled or replaced order), in one SQL statement.</summary>
        Task ReleaseStockAsync(int productId, int quantity);

        /// <summary>What the shop really sells right now: active products and the brands/categories they use.</summary>
        Task<ActiveCatalogSummary> GetActiveCatalogSummaryAsync();
    }

    /// <param name="ProductCount">Products shoppers can see.</param>
    /// <param name="BrandIds">Brands that have at least one of them.</param>
    /// <param name="TypeIds">Categories that have at least one of them.</param>
    public sealed record ActiveCatalogSummary(int ProductCount, IReadOnlyList<int> BrandIds, IReadOnlyList<int> TypeIds);

    public interface IUnitOfWorkTransaction : IAsyncDisposable
    {
        Task CommitAsync();
    }
}
