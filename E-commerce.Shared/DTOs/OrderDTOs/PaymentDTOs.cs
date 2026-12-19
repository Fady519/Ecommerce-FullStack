namespace E_commerce.Shared.DTOs.OrderDTOs
{
    /// <summary>What the browser needs to show Stripe's card form. The publishable key is public by design.</summary>
    public record PaymentConfigDTO(string? PublishableKey, bool TestMode);

    /// <param name="ClientSecret">Lets Stripe's card form pay this order's payment intent; null once it is paid.</param>
    /// <param name="Status">"requires_payment" or "succeeded".</param>
    public record OrderPaymentDTO(Guid OrderId, string? ClientSecret, decimal Amount, string Status);
}
