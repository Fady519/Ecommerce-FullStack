// Shared storefront helpers: one place for the shop's name, prices and product pictures.

export const STORE = {
  name: 'Velora',
  tagline: 'Everyday things, chosen well',
  city: 'Cairo, Egypt',
};

const egp = new Intl.NumberFormat('en-EG', {
  style: 'currency',
  currency: 'EGP',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});
const egpWithPiasters = new Intl.NumberFormat('en-EG', {
  style: 'currency',
  currency: 'EGP',
  currencyDisplay: 'code',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "EGP 1,249" (whole pounds) or "EGP 1,249.50" when there are piasters. */
export function formatPrice(value) {
  const n = Number(value) || 0;
  return Number.isInteger(n) ? egp.format(n) : egpWithPiasters.format(n);
}

const FALLBACK_IMAGE = '/placeholder-product.svg';

/** The API sends absolute URLs; seed data and old carts may hold "images/..." paths. */
export function productImage(item) {
  const raw = item?.pictureUrl || (Array.isArray(item?.images) ? item.images[0] : '') || '';
  if (!raw) return FALLBACK_IMAGE;
  if (/^https?:\/\//.test(raw) || raw.startsWith('/')) return raw;
  return '/' + raw;
}

export function onImageError(e) {
  if (!e.currentTarget.src.endsWith(FALLBACK_IMAGE)) e.currentTarget.src = FALLBACK_IMAGE;
}

/** "Only 3 left", "Out of stock" or nothing. */
export function stockLabel(stock) {
  if (stock == null) return null;
  if (stock <= 0) return { text: 'Out of stock', tone: 'danger' };
  if (stock <= 5) return { text: `Only ${stock} left`, tone: 'warning' };
  return null;
}

/** The API sometimes wraps lists ({ data }, { value }); always get a plain array back. */
export function asList(res) {
  if (Array.isArray(res)) return res;
  return res?.data || res?.value || [];
}
