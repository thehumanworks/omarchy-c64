import { test, expect } from '@playwright/test';
import { start, button, exerciseWebGL } from './helpers/desktop.js';

async function command(page, cmd) {
  await page.locator('.xterm-helper-textarea').focus();
  await page.keyboard.type(cmd);
  await page.keyboard.press('Enter');
}

test('Bash, real guest files and Omarchy theme templates share one live desktop', async ({
  page,
}) => {
  const verify = await start(page);
  await page.keyboard.press('Alt+e');
  await expect(button(page, 'README')).toBeVisible();
  await button(page, 'New file').click();
  await page.getByLabel('File name').fill('note.txt');
  await button(page, 'Create file').click();
  const editor = page.locator('.file-view textarea');
  await editor.fill('written on the desktop');
  await button(page, 'Save file').click();
  await expect(page.locator('.file-status')).toContainText('Saved');
  await page.keyboard.press('Alt+Enter');
  await expect(page.locator('.terminal-keys')).toBeHidden();
  await expect(page.locator('.xterm-helper-textarea')).toBeFocused();
  const terminal = page.locator('.xterm-rows');
  await expect(page.locator('.console')).toHaveAttribute('data-ready', 'true');
  await command(page, 'cat note.txt; echo "$BASH_VERSION" > version; uname -m');
  await expect(terminal).toContainText('written on the desktop');
  await expect(terminal).toContainText('i686');
  await button(page, 'Back to folder').click();
  await button(page, 'version').click();
  await expect(editor).toHaveValue(/^5\./);
  await button(page, 'Close Files').click();
  await command(page, 'omarchy theme set gruvbox && omarchy theme current');
  await expect(terminal).toContainText('Gruvbox');
  await command(page, 'head -1 ~/.local/state/omarchy/current/theme/ghostty.conf');
  await expect(terminal).toContainText('background = #282828');
  await expect(page.locator('.glass')).toHaveCSS('--accent', '#7daea3');
  await page.keyboard.press('Alt+t');
  await button(page, 'Everforest').click();
  await expect(page.locator('.glass')).toHaveCSS('--accent', '#7fbbb3');
  await expect
    .poll(
      async () => {
        await command(page, 'omarchy theme current');
        return terminal.textContent();
      },
      { intervals: [3000], timeout: 30000 },
    )
    .toContain('Everforest');
  verify();
});

test('launcher, shortcuts, workspaces, zoom and physical controls', async ({ page }) => {
  const verify = await start(page);
  await button(page, 'Omarchy menu').click();
  await expect(page.getByLabel('Search apps')).toBeFocused();
  await expect(button(page, 'Close launcher')).toBeHidden();
  await page.getByLabel('Search apps').fill('manual');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Welcome to Omarchy!').first()).toBeVisible();
  await page.keyboard.press('Alt+2');
  await button(page, 'Install').click();
  await expect(page.getByRole('link', { name: /Download ISO/ })).toHaveAttribute(
    'href',
    /4\.0\.1\.iso$/,
  );
  await button(page, 'Workspace 1').click();
  await button(page, 'Close Manual').click();
  await button(page, 'Zoom monitor').click();
  await expect(page.locator('.hardware')).toBeHidden();
  await button(page, 'Show room').click();
  const brightness = page.getByRole('slider', { name: 'Brightness' });
  await brightness.press('ArrowRight');
  await expect(brightness).toHaveAttribute('aria-valuenow', '53');
  await button(page, 'Power').click();
  await expect(page.locator('.glass')).toHaveClass(/off/);
  await button(page, 'Monitor power').click();
  await expect(button(page, 'Terminal')).toBeVisible();
  verify();
});

for (const [name, width, height] of [
  ['desk', 1440, 900],
  ['phone', 390, 844],
  ['panorama', 2560, 800],
]) {
  test(`Omarchy desktop at ${name} size`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await exerciseWebGL(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const verify = await start(page);
    await expect(page.locator('#gl')).toBeVisible();
    await expect(page.locator('.studio-layers')).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${name}.png`, {
      mask: [page.locator('.bar time')],
      maskColor: '#1a1b26',
    });
    verify();
  });
}

test.describe('touch desktop', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('tap launcher, resize a running guest, and resume after monitor power', async ({ page }) => {
    const verify = await start(page);
    await button(page, 'App launcher').tap();
    await page.locator('.launcher').getByTitle('Terminal').tap();
    await expect(page.locator('.console')).toHaveAttribute('data-ready', 'true');
    await page.setViewportSize({ width: 844, height: 390 });
    await button(page, 'Monitor power').tap();
    await expect(page.locator('.glass')).toHaveClass(/off/);
    await button(page, 'Monitor power').tap();
    await command(page, 'echo $((6*7))');
    await expect(page.locator('.xterm-rows')).toContainText('42');
    await command(page, 'omarchy launch manual');
    await expect(button(page, 'Close Manual')).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await button(page, 'Close Manual').tap();
    await button(page, 'Close Terminal').tap();
    await button(page, 'Themes').tap();
    await button(page, 'Everforest').tap();
    await expect(page.locator('.glass')).toHaveCSS('--accent', '#7fbbb3');
    verify();
  });
});

test('the guest and controls also work with WebGL disabled', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl2') return null;
      return original.call(this, type, ...args);
    };
  });
  const verify = await start(page);
  await button(page, 'Terminal').click();
  await expect(page.locator('.console')).toHaveAttribute('data-ready', 'true');
  await expect(page.locator('.xterm-rows')).toContainText('4.0.1-browser');
  await button(page, 'Zoom monitor').click();
  await expect(page.locator('.hardware')).toBeHidden();
  verify();
});
