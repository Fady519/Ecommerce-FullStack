import { describe, it, expect } from 'vitest';
import { formatPrice, stockLabel, productImage } from '../lib/store';

describe('store helpers', () => {
  it('formats prices in Egyptian pounds', () => {
    expect(formatPrice(1249)).toMatch(/^EGP\s1,249$/);
    expect(formatPrice(99.5)).toMatch(/^EGP\s99\.50$/);
  });

  it('labels low and missing stock only', () => {
    expect(stockLabel(0)).toEqual({ text: 'Out of stock', tone: 'danger' });
    expect(stockLabel(3)).toEqual({ text: 'Only 3 left', tone: 'warning' });
    expect(stockLabel(40)).toBeNull();
  });

  it('turns stored picture paths into URLs', () => {
    expect(productImage({ pictureUrl: 'images/catalog/a.webp' })).toBe('/images/catalog/a.webp');
    expect(productImage({ pictureUrl: 'https://cdn.example/a.webp' })).toBe('https://cdn.example/a.webp');
    expect(productImage({})).toBe('/placeholder-product.svg');
  });
});
