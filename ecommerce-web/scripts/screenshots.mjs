// Takes the README screenshots from the live site.
// Usage: node scripts/screenshots.mjs [siteUrl]
// Uses Microsoft Edge (installed on Windows) so no browser download is needed; set BROWSER_CHANNEL=chrome to use Chrome.
// The admin screenshot is taken only when SHOT_ADMIN_EMAIL and SHOT_ADMIN_PASSWORD are set.
/* global process */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const site = (process.argv[2] || 'https://ecommerce-full-stack-nine.vercel.app').replace(/\/$/, '');
const out = resolve(import.meta.dirname, '../../docs/screenshots');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await context.addInitScript(() => localStorage.setItem('theme', 'light'));
const page = await context.newPage();

async function shot(path, file, { wait, theme } = {}) {
  if (theme) await page.evaluate((t) => localStorage.setItem('theme', t), theme);
  await page.goto(site + path, { waitUntil: 'networkidle' });
  if (wait) await page.locator(wait).first().waitFor({ timeout: 20000 });
  // Let lazy images load.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: resolve(out, file) });
  console.log('saved', file);
}

await shot('/', '01_home.png', { wait: '.hero_tile img' });
await shot('/category/all', '02_catalog.png', { wait: '.product_card img' });
await shot('/category/Smartphones', '06_dark_mode.png', { wait: '.product_card img', theme: 'dark' });
await page.evaluate(() => localStorage.setItem('theme', 'light'));
// A smartphone makes a clean product shot.
const firstId = await page.evaluate(async (api) => {
  try {
    const types = await (await fetch(api + '/api/products/types')).json();
    const phones = types.find((t) => t.name === 'Smartphones');
    const res = await fetch(`${api}/api/products?pageSize=1${phones ? `&typeId=${phones.id}` : ''}`);
    return (await res.json()).data?.[0]?.id ?? null;
  } catch {
    return null;
  }
}, process.env.API_URL || 'https://ecommercesolution.runasp.net');
await shot(`/products/${firstId || 1}`, '05_product_details.png', { wait: '.pd_media img' });

if (process.env.SHOT_ADMIN_EMAIL && process.env.SHOT_ADMIN_PASSWORD) {
  await page.goto(site + '/login');
  await page.fill('input[type="email"]', process.env.SHOT_ADMIN_EMAIL);
  await page.fill('input[type="password"]', process.env.SHOT_ADMIN_PASSWORD);
  await page.locator('input[type="password"]').press('Enter');
  await page.getByRole('button', { name: /^Hi,/ }).waitFor({ timeout: 15000 });
  await shot('/admin', '03_admin_dashboard.png', { wait: '.admin_stats_grid' });
} else {
  console.log('admin screenshot skipped (no SHOT_ADMIN_EMAIL / SHOT_ADMIN_PASSWORD)');
}

await browser.close();
