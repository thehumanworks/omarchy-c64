import { test, expect } from '@playwright/test';
import { start, button, exerciseWebGL } from './helpers/desktop.js';

test.use({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });

// A reduced-motion trip must settle on the next paint. Waiting for
// eventual arrival would also pass if the full animation played.
async function nextFrame(glass) {
  return glass.evaluate(async (element) => {
    await new Promise(requestAnimationFrame);
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  });
}

test('the ticket, lamp and monitor share a room without replacing the guest', async ({ page }) => {
  const verify = await start(page);
  const ride = button(page, 'Ride the 17:02 train');
  const back = button(page, 'Return to the desk');
  const glass = page.locator('.glass');
  const home = await nextFrame(glass);
  const rows = page.locator('.xterm-rows');
  async function command(text) {
    await page.locator('.xterm-helper-textarea').focus();
    await page.keyboard.type(text);
    await page.keyboard.press('Enter');
  }

  await button(page, 'Workspace 2').click();
  await button(page, 'Terminal').click();
  await expect(page.locator('.console')).toHaveAttribute('data-ready', 'true');
  await command('service=1702; echo $((service + 1))');
  await expect(rows).toContainText('1703');
  await page.keyboard.press('Alt+m');
  await expect(button(page, 'Close Manual')).toBeVisible();

  await ride.press('Enter');
  expect((await nextFrame(glass)).width).toBeLessThan(home.width * 0.6);
  await expect(back).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Switch desk lamp').click();
  await expect(glass).toHaveClass(/night/);
  await page.keyboard.press('Escape');
  expect(await nextFrame(glass)).toEqual(home);
  // Returning with Escape must consume the event before it closes the focused app.
  await expect(button(page, 'Close Manual')).toBeVisible();
  await expect(button(page, 'Workspace 2')).toHaveAttribute('aria-pressed', 'true');

  await button(page, 'Monitor power').click();
  await expect(glass).toHaveClass(/off/);
  await ride.click();
  expect((await nextFrame(glass)).width).toBeLessThan(home.width * 0.6);
  await back.click();
  // Powering off collapses the raster vertically.
  expect((await nextFrame(glass)).width).toEqual(home.width);
  await expect(ride).toHaveAttribute('aria-pressed', 'false');
  await expect(glass).toHaveClass(/off/);
  await expect(glass).toHaveClass(/night/);
  await button(page, 'Monitor power').click();
  await button(page, 'Close Manual').click();
  await command('echo $((service - 1))');
  await expect(rows).toContainText('1701');
  verify();
});

test.describe('touch crossing', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('tap the glass to leave the wide view and restore the train to the CRT', async ({
    page,
  }) => {
    await exerciseWebGL(page);
    const verify = await start(page);
    const glass = page.locator('.glass');
    const home = await nextFrame(glass);
    const train = page.locator('.train');
    // The ticket itself is hidden in zoom. Riding the train must bring
    // back the hardware so there is still a way out of the room view.
    await button(page, 'Zoom monitor').tap();
    await expect(button(page, 'Ride the 17:02 train')).toBeHidden();
    await expect(train).toBeVisible();
    await train.tap();
    expect((await nextFrame(glass)).width).toBeLessThan(home.width * 0.6);
    await expect(button(page, 'Return to the desk')).toHaveAttribute('aria-pressed', 'true');
    await expect(train).toBeHidden();
    // Tap the glass right over an app. The first tap should bring the
    // camera back without launching the app under the finger.
    const terminal = await button(page, 'Terminal').boundingBox();
    await page.touchscreen.tap(terminal.x + terminal.width / 2, terminal.y + terminal.height / 2);
    expect(await nextFrame(glass)).toEqual(home);
    await expect(train).toBeVisible();
    await expect(page.locator('.window')).toHaveCount(0);
    await button(page, 'App launcher').tap();
    await expect(page.getByLabel('Search apps')).toBeVisible();
    verify();
  });
});
