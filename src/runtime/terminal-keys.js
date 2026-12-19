import { button, el, icon } from './widgets.js';
import { touchMode } from './viewport.js';

// ANSI cursor keys switch to SS3 in applications such as vi. Ctrl with
// Left/Right moves by word in the shell. Never interpret a whole paste as
// a modified keystroke.
function withControl(text) {
  if (/^[a-zA-Z@-_]$/.test(text)) return String.fromCharCode(text.charCodeAt(0) & 31);
  if (text === ' ') return '\x00';
  if (text === '?') return '\x7f';
  if (text.startsWith('\x1b') && /^(?:O|\[)[ABCDHF]$/.test(text.slice(1)))
    return `\x1b[1;5${text.at(-1)}`;
  return text;
}

// Keep the IME attached to the terminal while thumbs use the accessory
// keys. On WebKit a prevented pointerdown may suppress the synthetic click.
function bind(key, act, repeat = false) {
  let held = null;
  let timer;
  function stop() {
    clearTimeout(timer);
    held = null;
    key.classList.remove('held');
  }
  function tick() {
    if (!key.isConnected || document.hidden || !key.getClientRects().length) return stop();
    act();
    timer = setTimeout(tick, 85);
  }
  key.onpointerdown = (e) => {
    if (held !== null || e.button !== 0) return;
    e.preventDefault();
    key.setPointerCapture(e.pointerId);
    key.classList.add('held');
    held = e.pointerId;
    if (repeat) {
      act();
      timer = setTimeout(tick, 390);
    }
  };
  key.onpointerup = (e) => {
    if (held !== e.pointerId) return;
    stop();
    if (!repeat && key.contains(document.elementFromPoint(e.clientX, e.clientY))) act();
  };
  key.onpointercancel = key.onlostpointercapture = stop;
  key.onclick = (e) => {
    if (e.detail === 0) act();
  };
  window.addEventListener('blur', stop);
}

const arrows = [
  ['Home', 'ArrowLeftToLine', 'H'],
  ['Left', 'ArrowLeft', 'D'],
  ['Up', 'ArrowUp', 'A'],
  ['Down', 'ArrowDown', 'B'],
  ['Right', 'ArrowRight', 'C'],
  ['End', 'ArrowRightToLine', 'F'],
];

export function terminalKeys(term) {
  const root = el('div', 'terminal-keys');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Terminal keys');
  const row = el('div', 'key-row');
  const pad = el('div', 'key-row directions');
  pad.hidden = true;
  pad.id = 'terminal-directions';
  let armed = false;
  const ctrl = button('Ctrl', null);
  ctrl.textContent = 'Ctrl';
  function arm(state) {
    armed = state;
    ctrl.setAttribute('aria-pressed', state);
  }
  arm(false);
  bind(ctrl, () => {
    arm(!armed);
    if (armed) term.focus();
  });
  function send(text) {
    term.input(text, true);
  }
  function fixed(label, text) {
    const b = button(label, null);
    b.textContent = label;
    bind(b, () => send(text));
    return b;
  }
  const toggle = button('Arrow keys', 'Move');
  toggle.setAttribute('aria-controls', pad.id);
  toggle.setAttribute('aria-expanded', 'false');
  bind(toggle, () => {
    pad.hidden = !pad.hidden;
    toggle.setAttribute('aria-expanded', !pad.hidden);
  });
  for (const [name, symbol, letter] of arrows) {
    const key = button(name, symbol);
    bind(key, () => send(`\x1b${term.modes.applicationCursorKeysMode ? 'O' : '['}${letter}`), true);
    pad.append(key);
  }
  const enter = button('Enter', 'CornerDownLeft');
  bind(enter, () => send('\r'));
  pad.append(enter);
  const keyboard = button('Show keyboard', 'Keyboard');
  const focused = () => term.textarea === document.activeElement;
  function syncKeyboard() {
    const open = focused();
    keyboard.title = open ? 'Hide keyboard' : 'Show keyboard';
    keyboard.setAttribute('aria-label', keyboard.title);
    keyboard.replaceChildren(icon(open ? 'KeyboardOff' : 'Keyboard'));
    if (!open) arm(false);
  }
  bind(keyboard, () => (focused() ? term.blur() : term.focus()));
  row.append(
    fixed('Esc', '\x1b'),
    fixed('Tab', '\t'),
    ctrl,
    fixed('Ctrl+C', '\x03'),
    toggle,
    keyboard,
  );
  root.append(pad, row);
  return {
    root,
    transform(data) {
      if (!armed) return data;
      arm(false);
      return withControl(data);
    },
    attach() {
      const input = term.textarea;
      input.autocomplete = 'off';
      input.enterKeyHint = 'enter';
      input.addEventListener('focus', syncKeyboard);
      input.addEventListener('blur', syncKeyboard);
      // iOS and Android software keyboards can send editing events without
      // the keydown xterm normally handles for Return and Backspace.
      input.addEventListener('beforeinput', (e) => {
        if (!touchMode() || e.isComposing || !e.cancelable) return;
        const value = {
          insertLineBreak: '\r',
          insertParagraph: '\r',
          deleteContentBackward: '\x7f',
        }[e.inputType];
        if (!value) return;
        e.preventDefault();
        send(value);
      });
    },
  };
}

// xterm draws scrollback into a fixed surface. Native page scrolling
// cannot move it. Treat a tap as a request to type, and a drag as a
// scroll in character rows without opening or closing the keyboard.
export function touchTerminal(pane, term) {
  let drag = null;
  pane.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.pointerType !== 'touch') return;
    const height = pane.querySelector('.xterm-rows')?.clientHeight;
    if (!height) return;
    event.preventDefault();
    pane.setPointerCapture(event.pointerId);
    drag = {
      id: event.pointerId,
      y: event.clientY,
      start: term.buffer.active.viewportY,
      row: height / term.rows,
      moved: false,
    };
  });
  pane.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const delta = drag.y - event.clientY;
    if (!drag.moved && Math.abs(delta) < 6) return;
    drag.moved = true;
    term.scrollToLine(drag.start + Math.round(delta / drag.row));
  });
  pane.addEventListener('pointerup', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) term.focus();
    drag = null;
  });
  pane.addEventListener('lostpointercapture', () => {
    drag = null;
  });
}
