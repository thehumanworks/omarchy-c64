import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { DIST, collectErrors } from './helpers/page.js';
import { button, exerciseWebGL } from './helpers/desktop.js';

const html = readFileSync(DIST, 'utf8');
const detail = html.indexOf('<script id="om-detail">');
const pc = html.indexOf('<script id="om-pc">');

// Keep the parser open between chunks. This exercises the real handoff,
// including taps and focus, without server latency or production test hooks.
async function firstChunk(page) {
  await page.evaluate(
    (chunk) => {
      document.open();
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : get.call(this, type, ...args);
      };
      const animate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        const clip = animate.apply(this, args);
        if (this.matches('.study-rig, .studio-layers > div')) {
          clip.pause();
          clip.currentTime = 0;
        }
        return clip;
      };
      document.write(chunk);
    },
    html.slice(0, detail),
  );
  await expect(page.locator('.glass')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function desktopChunk(page) {
  await page.evaluate(
    (chunk) => {
      document.write(chunk);
      document.close();
    },
    html.slice(detail, pc),
  );
  await page.locator('.tiles').waitFor({ state: 'attached' });
}

async function seek(page, fraction) {
  await page.evaluate((f) => {
    for (const clip of document.getAnimations()) {
      if (clip.effect.target.matches('.study-rig, .studio-layers > div')) {
        clip.currentTime = f * clip.effect.getTiming().duration;
      }
    }
  }, fraction);
}

for (const [name, width, height, mobile] of [
  ['portrait', 393, 668, true],
  ['desk', 1280, 800, false],
]) {
  test.describe(`approach in ${name}`, () => {
    test.use({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile });
    test('one live screen from the first wide frame to the desktop', async ({ page }) => {
      const errors = collectErrors(page);
      await firstChunk(page);
      await expect(page.locator('#loader, .boot-room, #om-res, #om-pc')).toHaveCount(0);
      await expect(button(page, 'App launcher')).toBeInViewport();
      await expect(page.getByRole('heading', { name: 'Omarchy', exact: true })).toBeVisible();
      const glass = page.locator('.glass');
      const original = await glass.elementHandle();
      const initial = await glass.boundingBox();
      await expect(page).toHaveScreenshot(`boot-${name}.png`, {
        animations: 'allow',
        mask: [page.locator('.bar time')],
        maskColor: '#1a1b26',
      });
      await seek(page, 0.24);
      const halfway = await glass.boundingBox();
      expect(halfway.width).toBeGreaterThan(initial.width * 1.3);
      expect(halfway.y).toBeLessThan(initial.y);
      await desktopChunk(page);
      await page.evaluate(() => window.omarchyStudy);
      expect(await glass.boundingBox()).toEqual(halfway);
      await seek(page, 0.45);
      const near = await glass.boundingBox();
      expect(near.width).toBeGreaterThan(halfway.width);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(page.locator('body.study.ready')).toHaveCount(1);
      const last = await glass.boundingBox();
      expect(last.width).toBeGreaterThan(near.width);
      expect(last.width).toBeGreaterThan(initial.width * 1.8);
      expect(await original.evaluate((node) => node === document.querySelector('.glass'))).toBe(
        true,
      );
      await expect(glass).toHaveCSS('opacity', '1');
      await expect(page.locator('.study-rig')).toHaveCSS('transform', 'none');
      expect(errors).toEqual([]);
    });
  });
}

test('a launcher search started during the move survives the full desktop binding', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await firstChunk(page);
  await page.keyboard.press('Alt+Space');
  const search = page.getByLabel('Search apps');
  await search.fill('man');
  await expect(search).toBeFocused();
  await desktopChunk(page);
  await expect(search).toBeFocused();
  await expect(search).toHaveValue('man');
  await search.press('Enter');
  await expect(button(page, 'Close Manual')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('early touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('tapping a moving app launches it exactly once on arrival', async ({ page }) => {
    const errors = collectErrors(page);
    await firstChunk(page);
    await seek(page, 0.25);
    await button(page, 'App launcher').tap();
    await expect(page.getByLabel('Search apps')).not.toBeFocused();
    await page.locator('.launcher').getByTitle('Install').tap();
    await desktopChunk(page);
    await expect(button(page, 'Close Install')).toBeVisible();
    await expect(page.locator('.window')).toHaveCount(1);
    await expect(page.getByRole('link', { name: /Download ISO/ })).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('an unusually long PC download keeps the desk usable before the final landing', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await firstChunk(page);
  await desktopChunk(page);
  const finish = () =>
    page.evaluate(() => {
      for (const clip of document.getAnimations()) {
        if (clip.effect.target.matches('.study-rig, .studio-layers > div')) clip.finish();
      }
    });
  await finish();
  await expect
    .poll(() => page.locator('.study-rig').evaluate((el) => el.getAnimations().length))
    .toBe(0);
  await expect(page.locator('body')).toHaveClass(/approaching/);
  await expect(page.locator('#om-pc')).toHaveCount(0);
  await page.keyboard.press('Alt+m');
  await expect(button(page, 'Close Manual')).toBeVisible();
  await finish();
  await expect(page.locator('body.study.ready')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('reduced motion seats the visitor immediately with no camera or fade', async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await firstChunk(page);
  const before = await page.locator('.glass').boundingBox();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await desktopChunk(page);
  await expect(page.locator('body.study.ready')).toHaveCount(1);
  expect(await page.locator('.glass').boundingBox()).toEqual(before);
  await button(page, 'Manual').click();
  await expect(button(page, 'Close Manual')).toBeVisible();
  expect(errors).toEqual([]);
});

test('losing the graphics context keeps the live desktop and camera', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 800, height: 600 });
  await exerciseWebGL(page);
  await page.goto(`file://${DIST}`, { waitUntil: 'commit' });
  await expect(page.locator('body.study')).toHaveCount(1);
  const original = await page.locator('.glass').elementHandle();
  await expect(page.locator('.studio-layers')).toHaveCount(0);
  await page.locator('#gl').evaluate((canvas) => {
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await expect(page.locator('.studio-layers')).toBeVisible();
  await page.keyboard.press('Alt+m');
  await expect(button(page, 'Close Manual')).toBeVisible();
  await expect(page.locator('body.study.ready')).toHaveCount(1);
  expect(await original.evaluate((node) => node === document.querySelector('.glass'))).toBe(true);
  expect(errors).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('plain HTML provides working links', async ({ page }) => {
    await page.goto(`file://${DIST}`);
    await expect(page.locator('#loader')).toHaveCount(0);
    await expect(page.locator('#fallback a:visible')).toHaveCount(14);
  });
});
