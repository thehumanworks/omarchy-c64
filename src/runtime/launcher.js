import { sprite } from '../screen/sprites.js';
import { touchMode } from './viewport.js';
import { apps } from './catalog.js';
import { el, icon, button } from './widgets.js';

export function launcher(glass, open) {
  const layer = el('div', 'shade');
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', 'Launcher');
  layer.tabIndex = -1;
  const box = el('div', 'launcher');
  const search = el('input');
  search.placeholder = touchMode() ? 'Search' : 'Search apps…';
  search.type = 'search';
  search.enterKeyHint = 'go';
  search.autocomplete = 'off';
  search.autocapitalize = 'off';
  search.spellcheck = false;
  search.setAttribute('autocorrect', 'off');
  search.setAttribute('aria-label', 'Search apps');
  const field = el('div', 'search-line');
  const cancel = button('Close launcher', null, close);
  cancel.textContent = 'Cancel';
  cancel.className = 'touch-only';
  field.append(icon('Search'), search, cancel);
  const results = el('div', 'app-list');
  const empty = el('p', 'no-results', 'No apps found');
  empty.hidden = true;
  const buttons = Object.entries(apps).map(([id, [label, symbol, key]]) => {
    const b = button(label, symbol, () => open(id));
    const image = el('span', 'app-icon');
    image.innerHTML = sprite(id);
    b.append(image, label, el('small', '', `Alt + ${key}`));
    return b;
  });
  results.append(...buttons, empty);
  box.append(field, results);
  layer.append(box);
  glass.append(layer);
  layer.hidden = true;
  let index = 0;
  function select(step) {
    const visible = buttons.filter((b) => !b.hidden);
    empty.hidden = visible.length > 0;
    index = (index + step + visible.length) % visible.length || 0;
    for (const b of buttons) b.classList.toggle('selected', b === visible[index]);
    const selected = visible[index];
    if (
      selected &&
      (selected.offsetTop < results.scrollTop ||
        selected.offsetTop + selected.offsetHeight > results.scrollTop + results.clientHeight)
    ) {
      results.scrollTop = selected.offsetTop;
    }
  }
  search.oninput = () => {
    for (const b of buttons) b.hidden = !b.title.toLowerCase().includes(search.value.toLowerCase());
    index = 0;
    select(0);
  };
  layer.onkeydown = (e) => {
    if (e.isComposing || e.target.closest('button')) return;
    if (e.key === 'Enter') results.querySelector('.selected')?.click();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      select(e.key === 'ArrowDown' ? 1 : -1);
    }
  };
  function close() {
    layer.hidden = true;
    for (const node of glass.querySelectorAll('.bar,.tiles,.welcome')) node.inert = false;
  }
  function toggle() {
    if (!layer.hidden) return close();
    layer.hidden = false;
    for (const node of glass.querySelectorAll('.bar,.tiles,.welcome')) node.inert = true;
    search.value = '';
    search.oninput();
    if (touchMode()) layer.focus({ preventScroll: true });
    else search.focus({ preventScroll: true });
  }
  layer.onclick = (e) => {
    if (e.target === layer) close();
  };
  return { layer, close, toggle };
}

export function keyboard(ctx) {
  const actions = Object.fromEntries(
    Object.entries(apps).map(([id, [, , key]]) => [key.toLowerCase(), () => ctx.open(id)]),
  );
  Object.assign(actions, { ' ': ctx.launch, w: ctx.close, b: ctx.wallpaper, f: ctx.zoom });
  for (let i = 0; i < 5; i++) actions[i + 1] = () => ctx.workspace(i);
  window.addEventListener(
    'keydown',
    (e) => {
      if (!ctx.on()) {
        ctx.toggle();
        e.preventDefault();
        return;
      }
      if (e.key === 'Escape' && ctx.escape()) {
        e.preventDefault();
        return;
      }
      if (!e.altKey && !e.metaKey) return;
      const action =
        actions[e.code.startsWith('Key') ? e.code.slice(3).toLowerCase() : e.key.toLowerCase()];
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) action();
    },
    true,
  );
}
