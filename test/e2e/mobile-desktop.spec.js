import { test, expect } from '@playwright/test';
import { start, button } from './helpers/desktop.js';
import { swipe } from './helpers/touch.js';

const phone = { width: 393, height: 668 };
test.use({ hasTouch: true, isMobile: true, viewport: phone, reducedMotion: 'reduce' });

// Headless browsers don't have an OS keyboard. Reproduce Safari's smaller,
// sometimes panned visual viewport without changing the layout viewport.
// The same app also has to handle a real layout resize (see Files below).
async function keyboard(page, height, offsetTop = 0) {
  await page.evaluate(
    (bounds) => {
      for (const [name, value] of Object.entries(bounds)) {
        if (bounds.height)
          Object.defineProperty(visualViewport, name, { configurable: true, value });
        else delete visualViewport[name];
      }
      visualViewport.dispatchEvent(new Event('resize'));
      visualViewport.dispatchEvent(new Event('scroll'));
    },
    { height, offsetTop },
  );
  const glass = page.locator('.glass');
  if (!height) {
    await expect(glass).not.toHaveAttribute('data-editing', /.+/);
    return;
  }
  await expect
    .poll(() => glass.boundingBox())
    .toEqual({
      width: page.viewportSize().width,
      height,
      x: 0,
      y: offsetTop,
    });
}

// Check actual click targets too: bounding boxes alone won't reveal a
// button clipped by the curved monitor aperture or covered by another app.
async function usable(controls, count) {
  await expect(controls).toHaveCount(count);
  await expect
    .poll(() =>
      controls.evaluateAll((nodes) =>
        nodes
          .filter((node) => {
            const { left, top, width, height, bottom } = node.getBoundingClientRect();
            const y = visualViewport.offsetTop;
            const hit = document.elementFromPoint(left + width / 2, top + height / 2);
            return (
              top < y ||
              bottom > y + visualViewport.height + 0.5 ||
              !node.contains(hit) ||
              node.scrollWidth > node.clientWidth + 1
            );
          })
          .map((node) => node.title),
      ),
    )
    .toEqual([]);
}

test('the touch launcher opens without a keyboard and keeps all apps in reach', async ({
  page,
}) => {
  const verify = await start(page);
  const search = page.getByLabel('Search apps');
  const apps = page.locator('.app-list button:visible');
  await button(page, 'App launcher').tap();
  await expect(search).not.toBeFocused();
  await usable(apps, 8);
  await expect(page.locator('.launcher')).toHaveScreenshot('launcher.png');
  for (const [width, height] of [
    [320, 458],
    [568, 265],
    [844, 390],
    [768, 960],
    [393, 668],
  ]) {
    await page.setViewportSize({ width, height });
    await usable(apps, 8);
    await expect(page.locator('.app-list')).toHaveJSProperty('scrollTop', 0);
    await expect(search).not.toBeFocused();
  }
  await page.setViewportSize({ width: 568, height: 265 });
  await search.tap();
  await keyboard(page, 120, 12);
  await usable(apps, 8);
  await keyboard(page, 0);
  await page.setViewportSize(phone);
  await search.tap();
  await keyboard(page, 326, 35);
  await usable(apps, 8);
  await search.fill('nothing');
  await expect(page.getByText('No apps found')).toBeVisible();
  await search.fill('term');
  await usable(apps, 1);
  await page.keyboard.press('Enter');
  await keyboard(page, 0);
  await expect(button(page, 'Close Terminal')).toBeVisible();
  await expect(page.locator('.xterm-helper-textarea')).not.toBeFocused();
  await button(page, 'Open launcher').tap();
  await button(page, 'Close launcher').tap();
  await expect(button(page, 'Show keyboard')).toBeVisible();
  verify();
});

test('touch keys interrupt a live command and edit shell history without dropping focus', async ({
  page,
}) => {
  const verify = await start(page);
  const tap = (name) => button(page, name).tap();
  const rows = page.locator('.xterm-rows');
  const input = page.locator('.xterm-helper-textarea');
  await tap('Terminal');
  await expect(page.locator('.console')).toHaveAttribute('data-ready', 'true');
  await expect(input).not.toBeFocused();
  await tap('Show keyboard');
  await keyboard(page, 323, 28);
  await page.keyboard.type('sleep 60');
  await page.keyboard.press('Enter');
  await expect(rows).toContainText('sleep 60');
  await tap('Ctrl+C');
  await expect(rows).toContainText('^C');
  await page.keyboard.type('echo $?');
  await page.keyboard.press('Enter');
  await expect(rows).toContainText('130');
  await tap('Ctrl');
  await expect(button(page, 'Ctrl')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.insertText('l');
  await expect(rows).not.toContainText('sleep 60');
  await expect(button(page, 'Ctrl')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.type('echo REA');
  await tap('Tab');
  await expect(rows).toContainText('echo README');
  await tap('Arrow keys');
  await usable(page.locator('.terminal-keys button:visible'), 13);
  await expect(page.locator('.terminal-keys')).toHaveScreenshot('keyboard.png');
  await tap('Enter');
  await expect(rows).toContainText(/README\s*README/);
  await tap('Up');
  await tap('Home');
  await page.keyboard.type('x');
  await tap('End');
  await page.keyboard.type('y');
  await expect(rows).toContainText(/xecho README\s*y/);
  await tap('Ctrl+C');
  await expect(input).toBeFocused();
  await page.keyboard.type('echo one word');
  await tap('Ctrl');
  await tap('Left');
  await page.keyboard.type('second-');
  await expect(rows).toContainText('echo one second-word');
  await tap('Ctrl+C');
  await page.keyboard.type('seq 100x');
  // Some IMEs only send beforeinput for deletion and Return.
  await input.evaluate((field) => {
    for (const inputType of ['deleteContentBackward', 'insertLineBreak']) {
      field.dispatchEvent(
        new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true }),
      );
    }
  });
  await expect(rows).toContainText('100');
  await tap('Hide keyboard');
  await keyboard(page, 0);
  await tap('Arrow keys');
  await expect(input).not.toBeFocused();
  await expect(rows).toContainText(/99\s*100\s*~ /);
  const box = await rows.boundingBox();
  await swipe(page, { x: box.x + box.width / 2, y: box.y + box.height / 4 }, box.height / 2);
  await expect(rows).not.toContainText('100');
  await expect(input).not.toBeFocused();
  await page.locator('.xterm-screen').tap();
  await expect(input).toBeFocused();
  verify();
});

test('terminal prompt and navigation keys fit above short and landscape keyboards', async ({
  page,
}) => {
  const verify = await start(page);
  await button(page, 'Terminal').tap();
  await button(page, 'Arrow keys').tap();
  const input = page.locator('.xterm-helper-textarea');
  const keys = page.locator('.terminal-keys button:visible');
  for (const [width, height, visible] of [
    [320, 532, 229],
    [844, 390, 138],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator('.console').tap();
    await expect(input).toBeFocused();
    await keyboard(page, visible, 12);
    await usable(keys, 13);
    await expect
      .poll(async () => {
        const screen = await page.locator('.xterm-rows').boundingBox();
        const toolbar = await page.locator('.terminal-keys').boundingBox();
        return screen.height > 45 && screen.y + screen.height <= toolbar.y;
      })
      .toBe(true);
    // Simulate the system Back gesture, with focus still on the terminal.
    await button(page, 'Ctrl').tap();
    await keyboard(page, 0);
    await expect(button(page, 'Show keyboard')).toBeVisible();
    await expect(button(page, 'Ctrl')).toHaveAttribute('aria-pressed', 'false');
  }
  verify();
});

test('Files keeps Create, the editor and Save above a resizing Android keyboard', async ({
  page,
}) => {
  const verify = await start(page);
  const tap = (name) => button(page, name).tap();
  const glass = page.locator('.glass');
  await tap('Terminal');
  await tap('Open launcher');
  await tap('Files');
  await expect(button(page, 'README')).toBeVisible();
  await tap('New file');
  const name = page.getByLabel('File name');
  await expect(name).toBeFocused();
  await page.setViewportSize({ width: phone.width, height: 264 });
  await expect(glass).toHaveAttribute('data-editing', 'files');
  await name.fill('note.txt');
  await tap('Create file');
  await page.setViewportSize(phone);
  const editor = page.getByLabel('/root/note.txt');
  await editor.tap();
  await page.setViewportSize({ width: phone.width, height: 291 });
  await expect(glass).toHaveAttribute('data-editing', 'files');
  await editor.fill('A note from the phone.');
  await usable(page.locator('.file-tools button:visible'), 3);
  await tap('Hide keyboard');
  await page.setViewportSize(phone);
  await expect(editor).not.toBeFocused();
  await tap('Save file');
  await expect(page.locator('.file-status')).toContainText('Saved');
  await tap('Switch to Terminal');
  await expect(editor).toBeHidden();
  await tap('Switch to Files');
  await expect(editor).toHaveValue('A note from the phone.');
  verify();
});
