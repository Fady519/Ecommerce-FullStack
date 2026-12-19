// Takes the README screenshots from the live site.
// Usage: node scripts/screenshots.mjs [siteUrl]
// Uses Microsoft Edge (installed on Windows) so no browser download is needed; set BROWSER_CHANNEL=chrome to use Chrome.
// The admin screenshot is taken only when SHOT_ADMIN_EMAIL and SHOT_ADMIN_PASSWORD are set.
/* global process */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const site = (process.argv[2] || 'https://ecommerce-full-stack-nine.vercel.app').replace(/\/$/, '');
const api = (process.env.API_URL || 'https://ecommercesolution.runasp.net').replace(/\/$/, '');
const out = resolve(import.meta.dirname, '../../docs/screenshots');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });

/** A fresh browser context with the theme (and optionally a signed-in user) set before the site loads. */
async function newPage(theme, user) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await context.addInitScript(([t, u]) => {
    localStorage.setItem('theme', t);
    if (u) { localStorage.setItem('token', u.token); localStorage.setItem('user', JSON.stringify(u)); }
  }, [theme, user || null]);
  return context.newPage();
}

async function shot(page, path, file, wait) {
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

const light = await newPage('light');
await shot(light, '/', '01_home.png', '.hero_tile img');
await shot(light, '/category/all', '02_catalog.png', '.product_card img');

// A smartphone makes a clean product shot.
const types = await (await fetch(`${api}/api/products/types`)).json();
const phones = types.find((t) => t.name === 'Smartphones');
const firstPhone = (await (await fetch(`${api}/api/products?pageSize=1${phones ? `&typeId=${phones.id}` : ''}`)).json()).data?.[0];
await shot(light, `/products/${firstPhone?.id || 1}`, '05_product_details.png', '.pd_media img');

const dark = await newPage('dark');
await shot(dark, '/category/Smartphones', '06_dark_mode.png', '.product_card img');

if (process.env.SHOT_ADMIN_EMAIL && process.env.SHOT_ADMIN_PASSWORD) {
  // Sign in through the API (the password goes only to the store's own API) and open the console as that user.
  const res = await fetch(`${api}/api/authentication/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.SHOT_ADMIN_EMAIL.trim(), password: process.env.SHOT_ADMIN_PASSWORD }),
  });
  if (!res.ok) {
    console.log(`admin sign-in refused: HTTP ${res.status}${res.status === 401 ? ' (wrong email or password)' : ''}${res.status === 429 ? ' (too many attempts, wait a minute)' : ''}`);
  } else {
    const admin = await newPage('light', await res.json());
    await shot(admin, '/admin', '03_admin_dashboard.png', '.admin_stats_grid');
  }
} else {
  console.log('admin screenshot skipped (no SHOT_ADMIN_EMAIL / SHOT_ADMIN_PASSWORD)');
}

await browser.close();
