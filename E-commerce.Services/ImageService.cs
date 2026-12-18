using E_commerce.Services.Exceptions;
using E_commerce.ServicesAbstraction;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace E_commerce.Services
{
    /// <summary>
    /// Stores uploaded product pictures under wwwroot. Nothing from the client is trusted:
    /// - the file name is ignored (a name like "../../web.config" could escape the folder): the file gets a random name;
    /// - the type is read from the file's first bytes, not from the name or the Content-Type header,
    ///   and only JPEG, PNG, WebP and GIF are accepted (no SVG/HTML that a browser could run as a page);
    /// - the size is limited.
    /// </summary>
    public class ImageService(IWebHostEnvironment webHostEnvironment) : IImageService
    {
        public const long MaxBytes = 2 * 1024 * 1024;

        public async Task<string> SaveImageAsync(IFormFile imageFile, string folderName)
        {
            if (imageFile is null || imageFile.Length == 0)
                throw new InvalidImageException("The picture is empty.");
            if (imageFile.Length > MaxBytes)
                throw new InvalidImageException("The picture is larger than 2 MB.");
            if (!IsSafeFolderName(folderName))
                throw new ArgumentException("Invalid folder name.", nameof(folderName));

            byte[] header = new byte[12];
            await using (var probe = imageFile.OpenReadStream())
            {
                var read = await probe.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false);
                Array.Resize(ref header, read);
            }
            var extension = DetectExtension(header)
                ?? throw new InvalidImageException("Only JPEG, PNG, WebP or GIF pictures are allowed.");

            var uploadsFolder = Path.Combine(webHostEnvironment.WebRootPath, folderName);
            Directory.CreateDirectory(uploadsFolder);

            var fileName = $"{Guid.NewGuid():D}{extension}";
            await using (var target = new FileStream(Path.Combine(uploadsFolder, fileName), FileMode.CreateNew))
            await using (var source = imageFile.OpenReadStream())
            {
                await source.CopyToAsync(target);
            }
            return $"{folderName}/{fileName}";
        }

        /// <summary>
        /// Deletes a picture, but only one that this service uploaded: "{folder}/{guid}.{ext}" (or the older
        /// "{folder}/{guid}_{name}") directly under wwwroot. Seed pictures, external URLs and anything else stay.
        /// </summary>
        public void DeleteImage(string imageUrl)
        {
            if (!IsUploadedImage(imageUrl)) return;
            var webRoot = Path.GetFullPath(webHostEnvironment.WebRootPath);
            var filePath = Path.GetFullPath(Path.Combine(webRoot, imageUrl.Replace('/', Path.DirectorySeparatorChar)));
            if (!filePath.StartsWith(webRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) return;
            if (File.Exists(filePath))
                File.Delete(filePath);
        }

        internal static string? DetectExtension(ReadOnlySpan<byte> h)
        {
            if (h.Length >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF) return ".jpg";
            if (h.Length >= 8 && h[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A })) return ".png";
            if (h.Length >= 6 && h[0] == 'G' && h[1] == 'I' && h[2] == 'F' && h[3] == '8' && (h[4] == '7' || h[4] == '9') && h[5] == 'a') return ".gif";
            if (h.Length >= 12 && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') return ".webp";
            return null;
        }

        private static bool IsSafeFolderName(string folder) =>
            !string.IsNullOrWhiteSpace(folder) && folder.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');

        private static bool IsUploadedImage(string imageUrl)
        {
            if (string.IsNullOrWhiteSpace(imageUrl)) return false;
            var segments = imageUrl.Replace('\\', '/').Split('/');
            if (segments.Length != 2) return false;
            var (folder, fileName) = (segments[0], segments[1]);
            if (!IsSafeFolderName(folder) || folder.Equals("images", StringComparison.OrdinalIgnoreCase)) return false;

            const int GuidLength = 36;
            if (fileName.Length <= GuidLength || !Guid.TryParseExact(fileName[..GuidLength], "D", out _)) return false;
            return fileName[GuidLength] == '_'                                   // older uploads: {guid}_{original name}
                || fileName[GuidLength..] is ".jpg" or ".png" or ".gif" or ".webp"; // current uploads: {guid}.{ext}
        }
    }
}
