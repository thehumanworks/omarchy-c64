import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { DIST, collectErrors } from './helpers/page.js';

// Render exactly the bytes available to a streaming parser at each boundary.
// No timing overrides, delays or test-only routes in the shipped page.
function prefix(marker) {
  const html = readFileSync(DIST, 'utf8');
  const cut = html.indexOf(marker);
  expect(cut).toBeGreaterThan(0);
  return html.slice(0, cut);
}

for (const [name, width, height] of [
  ['portrait', 393, 668],
  ['desk', 1280, 800],
]) {
  test(`the ${name} startup screen works before the app arrives`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setContent(prefix('<picture>'));
    const logo = page.locator('.boot-logo');
    await expect(logo).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('status', { name: 'Starting Omarchy' })).toBeVisible();
    const first = await logo.boundingBox();
    expect(first.width).toBeGreaterThan(width / 4);
    await page.setContent(prefix('<script id="om-res">'));
    await page.locator('.boot-room img').evaluate((img) => img.decode());
    expect(await logo.boundingBox()).toEqual(first);
    const caption = page.locator('.boot-caption');
    await expect(caption).toBeInViewport({ ratio: 1 });
    const art = await page
      .locator('.boot-room img')
      .evaluate((img) => img.naturalWidth > img.naturalHeight);
    expect(art).toBe(width > height);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await expect(page).toHaveScreenshot(`boot-${name}.png`);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('.boot-stripes')).toHaveCSS('animation-name', 'spectrum');
    expect(errors).toEqual([]);
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the loader yields to working links', async ({ page }) => {
    await page.goto(`file://${DIST}`);
    await expect(page.locator('#loader')).toBeHidden();
    await expect(page.locator('#fallback a:visible')).toHaveCount(14);
  });
});
