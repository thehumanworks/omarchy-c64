import { touchMode, followKeyboard } from './viewport.js';
import { Snd } from '../audio/sid.js';
import { sprite } from '../screen/sprites.js';
import { study } from '../scene/study.js';
import { dials } from '../input/dials.js';
import { createGuest } from './guest.js';
import { el, icon, button } from './widgets.js';
import { appContent, apps, title } from './apps.js';

function home(resources, open, launch) {
  const welcome = el('main', 'welcome');
  const hero = el('div', 'brand');
  const logo = el('h1', '', 'Omarchy');
  logo.style.maskImage = `url("${resources.logo}")`;
  hero.append(logo, el('p', '', 'Beautiful, Fun & Opinionated Linux by DHH'));
  const dock = el('nav', 'dock');
  for (const id of ['terminal', 'manual', 'install', 'themes', 'links']) {
    const label = apps[id][0];
    const app = button(label, null, () => open(id));
    app.innerHTML = sprite(id);
    app.append(el('span', '', label));
    dock.append(app);
  }
  const hint = button('App launcher', null, launch);
  hint.className = 'hint';
  if (touchMode()) hint.append(icon('LayoutGrid'), 'Open launcher');
  else hint.append(el('kbd', '', 'Alt'), '+', el('kbd', '', 'Space'), 'Open launcher');
  welcome.append(hero, dock, hint);
  return welcome;
}

function launcher(glass, open) {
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

function clock() {
  const node = el('time');
  const weekday = el('span');
  const hours = document.createTextNode('');
  node.append(weekday, hours);
  function update() {
    const now = new Date();
    weekday.textContent = `${now.toLocaleDateString('en-GB', { weekday: 'short' })} `;
    hours.data = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    node.title = now.toLocaleDateString(undefined, { dateStyle: 'full' });
  }
  update();
  setInterval(update, 1000);
  return node;
}

function statusBar(ctx) {
  const { bar, resources, launch, open, workspace, zoom, toggle } = ctx;
  const menu = button('Omarchy menu', null, launch);
  menu.className = 'omenu';
  menu.style.maskImage = `url("${resources.icon}")`;
  bar.append(menu);
  const tabs = Array.from({ length: 5 }, (_, i) => {
    const tab = button(`Workspace ${i + 1}`, null, () => workspace(i));
    tab.textContent = i + 1;
    tab.className = 'workspace';
    bar.append(tab);
    return tab;
  });
  const sound = button('Enable sound', 'VolumeX', () => {
    Snd.init();
    Snd.setVol(Snd.vol ? 0 : 0.45);
    sound.replaceChildren(icon(Snd.vol ? 'Volume2' : 'VolumeX'));
    sound.title = Snd.vol ? 'Mute sound' : 'Enable sound';
    sound.setAttribute('aria-label', sound.title);
    Snd.key();
  });
  Snd.setVol(0);
  bar.append(
    clock(),
    button('Keyboard shortcuts', 'Keyboard', () => open('shortcuts')),
    sound,
    zoom,
    button('Power', 'Power', toggle),
  );
  return tabs;
}

function keyboard(ctx) {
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

function desktops(ctx) {
  const { glass, resources, bar, guest, zoom, toggle, wallpaper } = ctx;
  const spaces = Array.from({ length: 5 }, () => []);
  let current = 0;
  let active = null;
  const launcherUI = launcher(glass, open);
  const launch = () => {
    launcherUI.toggle();
    if (launcherUI.layer.hidden) focus(active);
  };
  const welcome = home(resources, open, launch);
  const tiles = el('div', 'tiles');
  glass.append(welcome, tiles);
  const tabs = statusBar({ bar, resources, launch, open, workspace, zoom, toggle });
  function workspace(index) {
    current = index;
    launcherUI.close();
    paint();
  }
  function focus(win) {
    active = win;
    for (const pane of tiles.children) pane.classList.toggle('focused', pane === win);
    if (win?.dataset.app === 'terminal') guest.focus();
    else if (win && !win.contains(document.activeElement)) win.focus({ preventScroll: true });
  }
  function paint() {
    const windows = spaces[current];
    tabs.forEach((tab, i) => {
      tab.classList.toggle('occupied', spaces[i].length > 0);
      tab.setAttribute('aria-pressed', i === current);
    });
    welcome.hidden = windows.length > 0;
    tiles.hidden = !windows.length;
    // Stack reference windows behind the newest one. Dismissing a document
    // returns to the index and never discards an open editor underneath it.
    const companion = windows.findLast((win) => win.dataset.app !== 'terminal');
    const visible = windows.filter((win) => win === companion || win.dataset.app === 'terminal');
    tiles.replaceChildren(...visible);
    for (const win of visible) {
      const other = visible.find((item) => item !== win);
      const swap = win.querySelector('.swap');
      swap.hidden = !other;
      if (other) {
        const name = other.getAttribute('aria-label');
        swap.textContent = name;
        swap.setAttribute('aria-label', `Switch to ${name}`);
        swap.onclick = () => focus(other);
      }
    }
    focus(visible.at(-1));
  }
  function close(win = active) {
    const windows = spaces[current];
    if (!windows.includes(win)) return;
    const editor = win.querySelector('textarea[data-dirty]');
    if (editor && !window.confirm('Discard unsaved changes?')) return;
    windows.splice(windows.indexOf(win), 1);
    paint();
  }
  function open(key) {
    launcherUI.close();
    const id = key.toLowerCase();
    const existing = spaces.flat().find((win) => win.dataset.app === id);
    if (existing) {
      const index = spaces.findIndex((space) => space.includes(existing));
      const space = spaces[index];
      if (id !== 'terminal') {
        space.splice(space.indexOf(existing), 1);
        space.push(existing);
      }
      workspace(index);
      focus(existing);
      return;
    }
    const win = el('section', 'window');
    win.dataset.app = id;
    win.tabIndex = -1;
    const header = el('header');
    const [label, symbol] = apps[id] || [title(id), 'BookOpen'];
    win.setAttribute('aria-label', label);
    const swap = el('button', 'swap');
    header.append(
      icon(symbol),
      el('span', 'window-title', label),
      swap,
      button('Open launcher', 'LayoutGrid', launch),
      button(`Close ${label}`, 'X', () => close(win)),
    );
    win.onpointerdown = () => focus(win);
    const body = appContent(id, {
      ...ctx,
      open,
      setTheme: (name) => {
        ctx.setTheme(name);
        close(win);
      },
    });
    win.append(header, body);
    const windows = spaces[current];
    windows.push(win);
    paint();
  }
  function escape() {
    if (!launcherUI.layer.hidden) {
      launcherUI.close();
      focus(active);
      return true;
    }
    if (!active || active.dataset.app === 'terminal') return false;
    close();
    return true;
  }
  keyboard({
    launch,
    open,
    close,
    escape,
    workspace,
    wallpaper,
    zoom: () => zoom.click(),
    toggle,
    on: ctx.on,
  });
  workspace(0);
  return { open, launch };
}

export async function desktop(resources, boot) {
  document.head.append(el('style', '', resources.styles));
  const glass = el('div', 'glass');
  const hardware = el('div', 'hardware');
  const bar = el('div', 'bar');
  document.body.append(glass, hardware);
  followKeyboard(glass);
  const scene = await study({ canvas: document.querySelector('#gl'), glass, hardware, resources });
  let powered = true;
  let enlarged = false;
  const zoom = button('Zoom monitor', 'Maximize', () => {
    enlarged = scene.zoom();
    zoom.replaceChildren(icon(enlarged ? 'Minimize' : 'Maximize'));
    zoom.title = enlarged ? 'Show room' : 'Zoom monitor';
    zoom.setAttribute('aria-label', zoom.title);
  });
  const guest = createGuest(boot, (name) => {
    if (name !== ctx.theme && Object.hasOwn(resources.themes, name)) setTheme(name, false);
  });
  guest.onControl((record) => {
    if (record === 'wallpaper') wallpaper();
    if (record === 'launcher') launch();
    if (record.startsWith('launch ') && Object.hasOwn(apps, record.slice(7))) open(record.slice(7));
  });
  let art = 0;
  const portrait = matchMedia('(max-aspect-ratio: 4/5)');
  portrait.addEventListener('change', paintWallpaper);
  function paintWallpaper() {
    const images = [
      portrait.matches ? resources.portrait : resources.fuji,
      resources.forest,
      resources.mesa,
    ];
    glass.style.backgroundImage = `url("${images[art]}")`;
  }
  function wallpaper() {
    art = (art + 1) % 3;
    paintWallpaper();
  }
  function setTheme(name, notify = true) {
    ctx.theme = name;
    const colors = resources.themes[name];
    for (const [key, value] of Object.entries(colors)) glass.style.setProperty(`--${key}`, value);
    art = 2;
    if (
      ['everforest', 'osaka-jade', 'kanagawa', 'hackerman', 'matte-black', 'white'].includes(name)
    )
      art = 0;
    if (
      ['gruvbox', 'retro-82', 'ristretto', 'miasma', 'last-horizon', 'flexoki-light'].includes(name)
    )
      art = 1;
    wallpaper();
    scene.color(colors.accent);
    guest.apply(name, colors, notify);
  }
  function toggle() {
    if (enlarged) zoom.click();
    powered = !powered;
    glass.classList.toggle('off', !powered);
    glass.inert = !powered;
    scene.power(powered);
    guest.pause(!powered || document.hidden);
    Snd.beep(powered ? 240 : 520, 0.14, 'sine', 0.22, powered ? 280 : -280);
  }
  document.addEventListener('visibilitychange', () => guest.pause(!powered || document.hidden));
  const ctx = {
    glass,
    bar,
    resources,
    guest,
    zoom,
    toggle,
    wallpaper,
    setTheme,
    on: () => powered,
  };
  setTheme('tokyo-night', false);
  glass.append(bar);
  dials({ hardware, glass, scene, toggle });
  const { open, launch } = desktops(ctx);
  function prop(name, label, action) {
    const target = button(label, null, () => {
      if (powered || name === 'lamp') action();
      else toggle();
    });
    target.className = `prop ${name}-prop`;
    hardware.append(target);
  }
  prop('book', 'Read the manual', () => open('manual'));
  prop('disk', 'Get Omarchy', () => open('install'));
  prop('lamp', 'Switch desk lamp', () => glass.classList.toggle('night', !scene.lamp()));
  prop('key', 'Start terminal', () => open('terminal'));
  glass.addEventListener('click', () => Snd.key());
  document.querySelector('link[rel=icon]').href = resources.icon;
  document.body.classList.add('ready', 'study');
  const loader = document.getElementById('loader');
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const reveal = loader.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 390,
      easing: 'ease-out',
    });
    await reveal.finished.catch(() => {});
  }
  loader.remove();
}
