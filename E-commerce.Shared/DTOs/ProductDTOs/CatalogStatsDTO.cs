namespace E_commerce.Shared.DTOs.ProductDTOs
{
    /// <summary>Real numbers for the storefront (home page, About): counted from the database, never typed by hand.</summary>
    public record CatalogStatsDTO(int Products, int Categories, int Brands);
}
