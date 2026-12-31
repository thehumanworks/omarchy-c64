import { verticalScreen } from '../scene/study-camera.js';
import { sprite } from '../screen/sprites.js';
import { study } from '../scene/study.js';
import { touchMode, followKeyboard } from './viewport.js';
import { launcher, keyboard } from './launcher.js';
import { apps } from './catalog.js';
import { el, icon, button } from './widgets.js';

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
  const { bar, resources, launch, open, workspace, zoom, toggle, sound } = ctx;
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
  bar.append(
    clock(),
    button('Keyboard shortcuts', 'Keyboard', () => open('shortcuts')),
    sound,
    zoom,
    button('Power', 'Power', toggle),
  );
  return tabs;
}

function controls(glass, hardware, scene) {
  const pending = [];
  let commands;
  function send(name, id) {
    if (commands) return commands[name](id);
    pending.push([name, id]);
  }
  const open = (id) => {
    scene.train.back();
    launcherUI.close();
    send('open', id);
  };
  const launcherUI = launcher(glass, open);
  const launch = () => (commands ? commands.launch() : launcherUI.toggle());
  const toggle = () => send('toggle');
  const on = () => commands?.on() ?? true;
  function bind(actions) {
    commands = actions;
    for (const [name, id] of pending) send(name, id);
    pending.length = 0;
  }
  function escape() {
    if (commands) return commands.escape();
    if (launcherUI.layer.hidden) return false;
    launcherUI.close();
    return true;
  }
  const actions = { open, launch, toggle, on, escape };
  for (const name of ['zoom', 'workspace', 'close', 'wallpaper', 'sound'])
    actions[name] = (id) => send(name, id);
  keyboard(actions);
  function prop(name, label, action) {
    const target = button(label, null, () => {
      if (on() || name === 'lamp') action();
      else toggle();
    });
    target.className = `prop ${name}-prop`;
    hardware.append(target);
  }
  prop('book', 'Read the manual', () => open('manual'));
  prop('disk', 'Get Omarchy', () => open('install'));
  prop('lamp', 'Switch desk lamp', () => glass.classList.toggle('night', !scene.lamp()));
  prop('key', 'Start terminal', () => open('terminal'));

  return { ...actions, launcherUI, bind };
}

// Create the room and its real controls in the first part of the file.
// The same DOM nodes retain focus, searches and taps through arrival.
export async function approach(resources) {
  const canvas = document.querySelector('#gl');
  const rig = el('div', 'study-rig');
  const glass = el('div', 'glass coast');
  const hardware = el('div', 'hardware');
  const bar = el('div', 'bar');
  let art = resources;
  const portrait = matchMedia(verticalScreen);
  function paint() {
    glass.style.backgroundImage = `url("${portrait.matches ? art.portrait : art.fuji}")`;
  }
  paint();
  portrait.addEventListener('change', paint);
  for (const [key, value] of Object.entries(resources.colors))
    glass.style.setProperty(`--${key}`, value);
  rig.append(glass, hardware);
  document.body.append(rig);
  followKeyboard(glass);
  const scene = await study({ canvas, rig, glass, hardware }, resources);
  const actions = controls(glass, hardware, scene);
  const zoom = button('Zoom monitor', 'Maximize', actions.zoom);
  const sound = button('Enable sound', 'VolumeX', actions.sound);
  const welcome = home(resources, actions.open, actions.launch);
  const tabs = statusBar({ ...actions, bar, resources, zoom, sound });
  tabs[0].setAttribute('aria-pressed', 'true');
  glass.prepend(bar, welcome);
  document.body.classList.add('approaching', 'study');
  return {
    glass,
    hardware,
    bar,
    welcome,
    zoom,
    sound,
    tabs,
    scene,
    launcherUI: actions.launcherUI,
    async refine(textures) {
      await scene.refine(textures);
      art = textures;
      paint();
      return { ...this, fuji: art.fuji, portrait: art.portrait };
    },
    bind(commands) {
      portrait.removeEventListener('change', paint);
      actions.bind(commands);
    },
  };
}
