import { gunzipSync } from 'node:zlib';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, inline } from '../../build/build.mjs';
import { contrast } from '../../build/touch-colors.mjs';
import * as content from '../../src/content/index.js';

const MAX_BYTES = 11 * 1024 * 1024;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'omarchy-build-'));
const out = path.join(dir, 'index.html');
await build(out);
const html = fs.readFileSync(out, 'utf8');

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('every template marker was filled in', () => {
  assert.ok(!html.includes('/*{{'), 'an unreplaced marker is left in the output');
});

test('the canvas and loader remain, without floating badges or input fields', () => {
  assert.ok(html.includes('id="gl"'));
  assert.ok(html.includes('id="loader"'));
  assert.ok(!html.includes('id="hint"'));
  assert.ok(!html.includes('id="command"'));
  assert.ok(!/<(?:input|textarea)\b/.test(html));
  assert.ok(html.includes('id="fallback"'));
  assert.ok(html.includes('class="sr"'));
});

test('the module script keeps its try/catch fallback', () => {
  assert.ok(html.includes('<script type="module" async>'));
  assert.ok(html.includes("document.body.classList.add('failed')"));
});

test('the 14 fallback links are in the plain HTML', () => {
  for (const entry of content.menu) {
    assert.ok(html.includes(`href="${entry.url}"`), `${entry.label} link is missing`);
  }
  const nav = html.slice(html.indexOf('<div id="fallback">'), html.indexOf('<div class="sr">'));
  assert.equal(nav.match(/<a href="http/g).length, 14);
});

test('the assets are inlined as base64', () => {
  assert.ok(html.includes('window.__OM_RES__'));
  assert.ok(html.includes('data:image/webp;base64,'));
  assert.ok(/"chargen":"[A-Za-z0-9+/]+=*"/.test(html), 'the character ROM is missing');
});

test('the stylesheet was inlined, not linked', () => {
  assert.ok(!html.includes('#hint.on'), 'a floating badge style remains');
  assert.ok(html.includes('body.ready #gl'), 'the reveal rule is missing');
  assert.ok(!html.includes('<link rel="stylesheet"'));
});

test('the first frame is independent of fonts, artwork, JavaScript and the guest', () => {
  const early = html.slice(0, html.indexOf('<picture>'));
  assert.ok(Buffer.byteLength(early) < 16 * 1024, 'show the boot signal in the first 16 KiB');
  assert.match(early, /class="boot-logo"/);
  assert.match(early, /class="boot-caption"/);
  assert.doesNotMatch(early, /@font-face|<script/);
  const painted = html.slice(0, html.indexOf('<script id="om-res">'));
  assert.ok(Buffer.byteLength(painted) < 240 * 1024, 'draw the full room within 240 KiB');
  assert.equal(painted.match(/data:image\/webp;base64,/g).length, 2);
});

const resources = JSON.parse(html.match(/window\.__OM_RES__ = (.*?);\s*<\/script>/s)[1]);

test('small touch labels have 4.5:1 contrast without changing guest colours', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  const source = JSON.parse(
    fs.readFileSync(new URL('../../vendor/guest/themes.json', import.meta.url)),
  );
  for (const [name, original] of Object.entries(source)) {
    const { touch_red, touch_accent, ...guest } = resources.themes[name];
    assert.deepEqual(guest, original, name);
    assert.ok(contrast(touch_red, guest.lighter_background) >= 4.5, `${name} Ctrl+C`);
    for (const surface of [guest.lighter_background, guest.background, guest.selection]) {
      assert.ok(contrast(touch_accent, surface) >= 4.5, `${name} accent on ${surface}`);
    }
  }
  const tokyo = resources.themes['tokyo-night'];
  assert.equal(tokyo.touch_accent, tokyo.accent);
  assert.equal(tokyo.touch_red, tokyo.red);
});

test('the PC runs from the inlined worker, firmware, kernel and root filesystem', () => {
  assert.ok(!html.includes('three-src'));
  assert.doesNotMatch(html, /<script[^>]+\bsrc=/i);
  const pc = JSON.parse(html.match(/window\.mountGuest\((\{.*?\})\);/s)[1]);
  assert.ok(html.indexOf('id="om-pc"') < 3 * 1024 * 1024, 'keep first paint below 3 MiB');
  const binary = (key) => Buffer.from(resources[key] || pc[key], 'base64');
  assert.equal(binary('kernel').toString('ascii', 514, 518), 'HdrS');
  assert.equal(gunzipSync(binary('bios')).length, 131072);
  assert.ok(gunzipSync(binary('worker')).length > 100000);
  assert.ok(binary('root').length > 1000000);
  assert.ok(binary('wasm').length > 100000);
  assert.equal(resources.themes['tokyo-night'].accent, '#7aa2f7');
  assert.match(resources.licenses, /David Heinemeier Hansson/);
});

test(`the page is a single file under ${(MAX_BYTES / 1024 / 1024).toFixed(1)} MB`, () => {
  const bytes = Buffer.byteLength(html);
  assert.ok(bytes < MAX_BYTES, `${(bytes / 1024).toFixed(0)} kB is too big`);
  assert.ok(bytes > 300 * 1024, 'suspiciously small: did the bundle make it in?');
});

test('a missing marker fails the build loudly', () => {
  assert.equal(inline('a/*{{X}}*/b', 'X', 'Q'), 'aQb');
  assert.throws(() => inline('no marker here', 'APP', 'x'), /missing the/);
});

test('the three.js MIT licence notice ships inside the page', () => {
  assert.ok(html.includes('Three.js Authors'), 'the three.js copyright line is missing');
  assert.ok(html.includes('SPDX-License-Identifier: MIT'), 'the SPDX MIT identifier is missing');
});
