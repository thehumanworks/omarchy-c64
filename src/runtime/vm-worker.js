// One PC, two UARTs. COM1 carries raw PTY bytes; COM2 only carries control records.
import { V86 } from 'v86';

let pc;
const encoder = new TextEncoder();
const pending = [];
let output = [];
let line = '';
let shell = false;
function flush() {
  self.postMessage({ output: Uint8Array.from(output) });
  output = [];
}
function control(byte) {
  if (byte !== 10) {
    if (line.length < 12000) line += String.fromCharCode(byte);
    return;
  }
  const record = line.trim();
  line = '';
  if (record === 'shell') {
    shell = true;
    for (const data of pending.splice(0)) send(data);
  }
  self.postMessage({ record });
}
function send(data) {
  if (!shell) pending.push(data);
  else pc.serial_send_bytes(data.port, encoder.encode(data.text));
}
async function unpack(encoded) {
  const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
async function boot({ bios, wasm, kernel, root, cols }) {
  const [firmware, code, initrd] = await Promise.all([bios, wasm, root].map(unpack));
  pc = new V86({
    wasm_fn: async (imports) => (await WebAssembly.instantiate(code, imports)).instance.exports,
    bios: { buffer: firmware },
    bzimage: { buffer: Uint8Array.from(atob(kernel), (c) => c.charCodeAt(0)).buffer },
    initrd: { buffer: initrd },
    memory_size: 96 << 20,
    cmdline: `console=ttyS0,115200 tsc=reliable quiet loglevel=0 termcols=${cols}`,
    uart1: true,
    disable_keyboard: true,
    disable_mouse: true,
    disable_speaker: true,
    autostart: true,
  });
  pc.add_listener('serial0-output-byte', (b) => {
    if (!output.length) setTimeout(flush, 10);
    output.push(b);
  });
  pc.add_listener('serial1-output-byte', control);
}
self.onmessage = ({ data }) => {
  if (data.root) boot(data).catch((error) => self.postMessage({ error: error.message }));
  else if (data.paused !== undefined) {
    if (data.paused) pc?.stop();
    else pc?.run();
  } else send(data);
};
