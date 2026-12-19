import { terminalKeys, touchTerminal } from './terminal-keys.js';
import { touchMode } from './viewport.js';
import { el } from './widgets.js';
import { fileChannel } from './files.js';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';

async function startWorker({ worker, ...images }, onmessage, onerror) {
  const compressed = new Response(Uint8Array.from(atob(worker), (c) => c.charCodeAt(0)));
  const script = await new Response(
    compressed.body.pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer();
  const blob = new Blob([script], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const vm = new Worker(url);
  URL.revokeObjectURL(url);
  vm.onerror = onerror;
  vm.onmessage = onmessage;
  vm.postMessage({ ...images, cols: innerWidth < 520 ? 36 : 72 });
  return vm;
}

// The emulator travels with the disk image. A single promise keeps early
// input and resize events in order even on a slow connection.
export function createGuest(boot, onTheme) {
  const term = new Terminal({
    fontFamily: 'Jet, monospace',
    fontSize: 14,
    fontWeight: 500,
    cursorBlink: true,
    scrollback: 1500,
    allowProposedApi: false,
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  const post = (message) => machine.then((vm) => vm?.postMessage(message));
  const send = (text, port = 1) => post({ text, port });
  const channel = fileChannel(send);
  const pane = el('div', 'console');
  const host = el('div', 'terminal-host');
  pane.append(host);
  const keys = terminalKeys(term);
  const body = el('div', 'terminal-body');
  body.append(pane, keys.root);
  touchTerminal(pane, term);
  pane.addEventListener('click', (event) => {
    if (event.pointerType === 'mouse') term.focus();
  });
  let opened = false;
  function resize() {
    if (!pane.offsetWidth) return;
    const size = Math.max(12, Math.min(18, Math.round(pane.offsetWidth / 46)));
    // Keep the prompt legible on phones. FitAddon measures the unpadded
    // host so neither the last line nor the rightmost column gets clipped.
    const phone = Math.min(14, Math.floor(pane.offsetWidth / 25));
    const maximum = pane.clientHeight < 155 ? 13 : 16;
    term.options.fontSize = touchMode() ? Math.min(maximum, Math.max(size, phone)) : size;
    fit.fit();
  }
  new ResizeObserver(resize).observe(pane);
  term.onResize(({ cols, rows }) => send(`size ${rows} ${cols}\n`));
  term.onData((text) => send(keys.transform(text), 0));
  term.writeln('Booting Arch Linux 32 …');
  let signal;
  const ready = new Promise((resolve) => {
    signal = resolve;
  });
  let started = false;
  let control = () => {};
  let timeout;
  function fail() {
    clearTimeout(timeout);
    if (started || pane.dataset.ready === 'false') return;
    signal();
    pane.dataset.ready = 'false';
    term.writeln('Guest unavailable. Reload in a WebAssembly-enabled browser.');
  }
  function receive({ data }) {
    if (data.error) fail();
    if (data.record?.startsWith('file ')) channel.accept(data.record);
    if (data.output) term.write(data.output);
    if (data.record === 'shell') {
      started = true;
      signal();
      clearTimeout(timeout);
      pane.dataset.ready = 'true';
    }
    if (data.record) control(data.record);
    if (data.record?.startsWith('theme ')) onTheme(data.record.slice(6));
  }
  const machine = boot
    .then((images) => {
      timeout = setTimeout(fail, 45000);
      return startWorker(images, receive, fail);
    })
    .catch(fail);
  return {
    pane: body,
    ready,
    async request(...args) {
      // A slow download should not use up the file service's response timer.
      if (!(await machine)) throw new Error('Guest unavailable. Reload the page to try again.');
      return channel.request(...args);
    },
    onControl(fn) {
      control = fn;
    },
    focus() {
      if (!opened) {
        term.open(host);
        keys.attach();
        opened = true;
      }
      resize();
      if (!touchMode()) term.focus();
    },
    pause(paused) {
      post({ paused });
    },
    apply(name, colors, notify) {
      const { background, foreground, accent, red, green, blue, yellow, magenta, cyan } = colors;
      term.options.theme = {
        background,
        foreground,
        cursor: accent,
        red,
        green,
        blue,
        yellow,
        magenta,
        cyan,
        brightBlue: colors.bright_blue,
        brightGreen: colors.bright_green,
      };
      if (notify) send(`theme ${name}\n`);
    },
  };
}
