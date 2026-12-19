using System.ComponentModel.DataAnnotations;

namespace E_commerce.Shared.DTOs.OrderDTOs
{
    // A record (not a class with a primary constructor): records turn the parameters into public
    // properties, so the address can be read from JSON and written back to it.
    // The limits match the database columns, so a too-long value is a clear 400 instead of a SQL error (500).
    public record AddressDTO(
        [Required, StringLength(50, MinimumLength = 2)] string FirstName,
        [Required, StringLength(50, MinimumLength = 2)] string LastName,
        [Required, StringLength(50, MinimumLength = 2)] string City,
        [Required, StringLength(50, MinimumLength = 2)] string Country,
        [Required, StringLength(100, MinimumLength = 3)] string Street,
        // Egyptian mobile (010, 011, 012 or 015 + 8 digits, optionally +20). Required for orders (checked by the
        // order service), optional for the saved address so older accounts keep working.
        [RegularExpression(AddressDTO.EgyptianMobilePattern, ErrorMessage = "Enter an Egyptian mobile number, e.g. 01012345678.")] string? Phone = null)
    {
        public const string EgyptianMobilePattern = @"^(\+20|0)1[0125][0-9]{8}$";

        /// <summary>01XXXXXXXXX, whatever form it was typed in.</summary>
        public static string? NormalizePhone(string? phone) =>
            string.IsNullOrWhiteSpace(phone) ? null : phone.Trim().StartsWith("+20") ? "0" + phone.Trim()[3..] : phone.Trim();
    }
}