/* global process */
import { test, expect } from '@playwright/test';

// Accounts used by the scenarios. The demo customer is public (it is listed in the README);
// the admin account is private, so its credentials are only read from the environment.
const CUSTOMER_EMAIL = process.env.E2E_CUSTOMER_EMAIL || 'customer@demo.store';
const CUSTOMER_PASSWORD = process.env.E2E_CUSTOMER_PASSWORD || 'Demo@Store2026';
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

async function signIn(page, email, password) {
  await page.goto('/login');
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.locator('input[type="password"]').press('Enter');
  await expect(page.getByRole('button', { name: /^Hi,/ })).toBeVisible({ timeout: 10000 });
}

test.describe('Velora storefront', () => {
  test('a visitor browses, searches and opens a product', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Velora/);
    await expect(page.locator('.hero_stats dd').first()).not.toHaveText('–', { timeout: 10000 });

    const search = page.getByRole('searchbox', { name: 'Search products' });
    await search.fill('iPhone');
    await search.press('Enter');
    await expect(page).toHaveURL(/search\?query=iPhone/);
    await expect(page.locator('.product_card').first()).toBeVisible({ timeout: 10000 });

    await page.goto('/category/all');
    const cards = page.locator('.product_card');
    await expect(cards.first()).toBeVisible({ timeout: 10000 });
    await expect(cards).toHaveCount(24);

    // More products load as the visitor scrolls.
    await page.locator('.catalog_more').scrollIntoViewIfNeeded();
    await expect.poll(() => cards.count(), { timeout: 10000 }).toBeGreaterThan(24);

    await cards.first().locator('.pc_link').click();
    await expect(page).toHaveURL(/\/products\/\d+/);
    await expect(page.locator('.pd_price')).toContainText('EGP');
  });

  test('a guest fills the cart, signs in and the cart is kept', async ({ page }) => {
    await page.goto('/category/all');
    await page.locator('.pc_add:not([disabled])').first().click();
    await page.goto('/cart');
    await expect(page.locator('.cart_line')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Sign in to check out' })).toBeVisible();

    await signIn(page, CUSTOMER_EMAIL, CUSTOMER_PASSWORD);
    await page.goto('/cart');
    await expect(page.locator('.cart_line').first()).toBeVisible();
    await page.getByRole('button', { name: /Go to checkout/ }).click();
    await expect(page).toHaveURL(/checkout/);
    await expect(page.getByRole('button', { name: /Place order/ })).toBeVisible();
  });

  test('the administrator opens the admin console', async ({ page }) => {
    test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD to run the admin scenario.');
    await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);

    await page.goto('/admin');
    await expect(page.locator('.admin_dashboard_page')).toBeVisible({ timeout: 10000 });
    await page.locator('button:has-text("Products Catalog")').click();
    await expect(page).toHaveURL(/tab=products/);
    await page.locator('button:has-text("Categories & Brands")').click();
    await expect(page).toHaveURL(/tab=catalog/);
  });
});
