import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
import esbuild from 'esbuild';
import { touchColors } from './touch-colors.mjs';

const bytes = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url));
const guest = (name) => bytes(`vendor/guest/${name}`);
const packed = (data) => gzipSync(data, { level: 9 }).toString('base64');

export async function guestAssets() {
  const worker = await esbuild.build({
    entryPoints: [new URL('../src/runtime/vm-worker.js', import.meta.url).pathname],
    // An offline WebKit worker has an opaque origin and cannot create a
    // nested blob worker. Prefer v86's own timer fallback on opaque origins.
    banner: { js: 'const NestedWorker = location.origin === "null" ? undefined : self.Worker;' },
    define: { require: 'undefined', process: 'undefined', Worker: 'NestedWorker' },
    external: ['node:*', 'crypto', 'fs', 'perf_hooks'],
    bundle: true,
    write: false,
    minify: true,
    target: 'es2022',
    format: 'iife',
  });
  const themes = JSON.parse(guest('themes.json'));
  for (const palette of Object.values(themes)) Object.assign(palette, touchColors(palette));
  return {
    worker: packed(worker.outputFiles[0].contents),
    wasm: packed(bytes('node_modules/v86/build/v86.wasm')),
    bios: packed(guest('seabios.bin')),
    kernel: guest('bzImage').toString('base64'),
    root: guest('root.cpio.gz').toString('base64'),
    logo: `data:image/svg+xml;base64,${guest('logo.svg').toString('base64')}`,
    icon: `data:image/png;base64,${guest('icon.png').toString('base64')}`,
    themes,
    licenses: [
      'vendor/guest/LICENSE',
      ...['v86', 'lucide', '@xterm/xterm', '@xterm/addon-fit', '@fontsource/jetbrains-mono'].map(
        (name) => `node_modules/${name}/LICENSE`,
      ),
    ]
      .map((file) => `${file}\n${bytes(file)}`)
      .join('\n\n'),
  };
}
export function terminalStyles() {
  return (
    [500, 700]
      .map((weight) => {
        const font = bytes(
          `node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff2`,
        );
        return `@font-face{font-family:Jet; font-weight:${weight};src:url(data:font/woff2;base64,${font.toString('base64')})}`;
      })
      .join('\n') + bytes('node_modules/@xterm/xterm/css/xterm.css')
  );
}
