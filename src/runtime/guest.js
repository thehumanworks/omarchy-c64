import { fileChannel } from './files.js';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';

export async function createGuest({ worker }, boot, onTheme) {
  const compressed = new Blob([Uint8Array.from(atob(worker), (c) => c.charCodeAt(0))]);
  const script = await new Response(
    compressed.stream().pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer();
  const blob = new Blob([script], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const vm = new Worker(url);
  URL.revokeObjectURL(url);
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
  const send = (text, port = 1) => vm.postMessage({ text, port });
  const channel = fileChannel(send);
  const pane = document.createElement('div');
  pane.className = 'console';
  let opened = false;
  function resize() {
    if (!pane.offsetWidth) return;
    term.options.fontSize = Math.max(12, Math.min(18, Math.round(pane.offsetWidth / 46)));
    fit.fit();
  }
  new ResizeObserver(resize).observe(pane);
  term.onResize(({ cols, rows }) => send(`size ${rows} ${cols}\n`));
  term.onData((text) => send(text, 0));
  term.writeln('Booting Arch Linux 32 …');
  let started = false;
  let control = () => {};
  const fail = () => {
    if (!started) term.writeln('Guest unavailable. Reload in a WebAssembly-enabled browser.');
  };
  let timeout;
  vm.onerror = fail;
  vm.onmessage = ({ data }) => {
    if (data.error) fail();
    if (data.record?.startsWith('file ')) channel.accept(data.record);
    if (data.output) term.write(data.output);
    if (data.record === 'shell') {
      started = true;
      clearTimeout(timeout);
      pane.dataset.ready = 'true';
    }
    if (data.record) control(data.record);
    if (data.record?.startsWith('theme ')) onTheme(data.record.slice(6));
  };
  const cols = innerWidth < 520 ? 36 : 72;
  boot.then((images) => {
    timeout = setTimeout(fail, 45000);
    vm.postMessage({ ...images, cols });
  });
  return {
    pane,
    request: channel.request,
    onControl(fn) {
      control = fn;
    },
    focus() {
      if (!opened) {
        term.open(pane);
        opened = true;
      }
      resize();
      term.focus();
    },
    pause(paused) {
      vm.postMessage({ paused });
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
