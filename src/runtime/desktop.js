import { verticalScreen } from '../scene/study-camera.js';
import { departure } from '../audio/departure.js';
import { Snd } from '../audio/sid.js';
import { apps } from './catalog.js';
import { dials } from '../input/dials.js';
import { createGuest } from './guest.js';
import { el, icon, button } from './widgets.js';
import { appContent, title } from './apps.js';

function desktops(ctx) {
  const { glass, welcome, tabs, guest } = ctx;
  const spaces = Array.from({ length: 5 }, () => []);
  let current = 0;
  let active = null;
  const { launcherUI } = ctx;
  const launch = () => {
    launcherUI.toggle();
    if (launcherUI.layer.hidden) focus(active);
  };
  const tiles = el('div', 'tiles');
  glass.append(tiles);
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
  paint();
  return { open, launch, workspace, escape, close };
}

export function desktop(resources, boot, view) {
  document.head.append(el('style', '', resources.styles));
  const { glass, hardware, zoom, scene, sound } = view;
  let powered = true;
  let enlarged = false;
  function changeZoom() {
    enlarged = scene.zoom();
    zoom.replaceChildren(icon(enlarged ? 'Minimize' : 'Maximize'));
    zoom.title = enlarged ? 'Show room' : 'Zoom monitor';
    zoom.setAttribute('aria-label', zoom.title);
  }
  function changeSound() {
    Snd.init();
    Snd.setVol(Snd.vol ? 0 : 0.45);
    sound.replaceChildren(icon(Snd.vol ? 'Volume2' : 'VolumeX'));
    sound.title = Snd.vol ? 'Mute sound' : 'Enable sound';
    sound.setAttribute('aria-label', sound.title);
    Snd.key();
  }
  Snd.setVol(0);
  scene.train.connect(() => {
    if (enlarged) changeZoom();
    if (Snd.ctx && Snd.vol) return departure(Snd.ctx, Snd.master);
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
  const portrait = matchMedia(verticalScreen);
  portrait.addEventListener('change', paintWallpaper);
  function paintWallpaper() {
    glass.classList.toggle('coast', art === 0);
    const images = [portrait.matches ? view.portrait : view.fuji, resources.forest, resources.mesa];
    scene.color(['#f09191', '#71cca7', '#f19c60'][art], resources.themes[ctx.theme].accent);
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
    ...view,
    resources,
    guest,
    zoom,
    toggle,
    wallpaper,
    setTheme,
    on: () => powered,
  };
  setTheme('tokyo-night', false);
  dials({ hardware, glass, scene, toggle });
  const actions = desktops(ctx);
  const { open, launch } = actions;
  glass.addEventListener('click', () => Snd.key());
  document.querySelector('link[rel=icon]').href = resources.icon;
  view.bind({ ...actions, on: ctx.on, zoom: changeZoom, toggle, sound: changeSound, wallpaper });
  scene.connect(guest.ready);
}
