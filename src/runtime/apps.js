import { files } from './files.js';
import { documents, menu } from '../content/index.js';
import { el, button, icon, link } from './widgets.js';

export const apps = {
  terminal: ['Terminal', 'Terminal', 'Enter'],
  files: ['Files', 'Folder', 'E'],
  manual: ['Manual', 'BookOpen', 'M'],
  install: ['Install', 'Download', 'I'],
  themes: ['Themes', 'Palette', 'T'],
  links: ['Links', 'Globe', 'L'],
  shortcuts: ['Shortcuts', 'Keyboard', 'K'],
  about: ['About', 'Info', 'A'],
};
export const title = (name) => name.replaceAll('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const external = (key) => menu.find((item) => item.label === key).url;

function article(doc) {
  const box = el('article', 'reading');
  box.append(link('Open on omarchy.org', doc.url));
  for (const [kind, text, detail] of doc.nodes) {
    if (kind === 'A') box.append(link(text, detail));
    else if (kind === 'KV') {
      const row = el('p');
      row.append(el('strong', '', text), document.createTextNode(`  ${detail}`));
      box.append(row);
    } else box.append(el({ H2: 'h2', H3: 'h3', LI: 'li' }[kind] || 'p', '', text));
  }
  return box;
}

function links(open) {
  const box = el('div', 'directory');
  for (const { label, url } of menu) {
    const name =
      { GITHUB: 'GitHub', ISO: 'ISO', AIR: 'Artists in Residence' }[label] ||
      title(label.toLowerCase());
    if (documents[label]) {
      const b = button(name, null, () => open(label));
      b.append(name, icon('ChevronRight'));
      box.append(b);
    } else box.append(link(name, url));
  }
  box.append(link('DHH', 'https://dhh.dk/'), link('C64 edition', '#c64'));
  return box;
}
function install() {
  const box = el('article', 'reading');
  const download = link('Download ISO · 4.0.1', external('ISO'));
  download.className = 'primary';
  box.append(
    el('h2', '', 'Install Omarchy'),
    el(
      'p',
      '',
      'The full distribution includes Arch Linux, Hyprland and the Omarchy desktop. This download is for a 64-bit PC.',
    ),
    download,
    el('p', '', 'Back up your data first. The default installation erases the selected drive.'),
    link('Latest release and installation guide', 'https://omarchy.org/'),
    link('Security', external('SECURITY')),
  );
  return box;
}
function shortcuts() {
  const box = el('article', 'reading');
  box.append(
    el('h2', '', 'Keyboard shortcuts'),
    el('p', '', 'Use Alt in place of Super when your browser or OS reserves a shortcut.'),
  );
  const touch = el('div', 'touch-guide');
  touch.append(
    el('h2', '', 'Touch controls'),
    el(
      'p',
      '',
      'Tap the terminal or its keyboard button to type. Use the four arrows to reveal the cursor keys. Hold a direction to repeat it.',
    ),
    el(
      'p',
      '',
      'Tap Ctrl, then a letter. Try Ctrl + L to clear the terminal. Ctrl+C stops a running command.',
    ),
  );
  box.prepend(touch);
  const keys = [
    ['Space', 'Launcher'],
    ['1 – 5', 'Workspace'],
    ...Object.values(apps).map(([label, , key]) => [key, label]),
    ['W', 'Close focused window'],
    ['F', 'Zoom monitor'],
    ['B', 'Cycle wallpaper'],
  ];
  for (const [key, label] of keys) {
    const row = el('div', 'binding', label);
    row.append(el('kbd', '', `Alt + ${key}`));
    box.append(row);
  }
  return box;
}
function about(resources) {
  const box = el('article', 'reading');
  box.append(
    el('h2', '', 'Omarchy 4.0.1 · Browser edition'),
    el(
      'p',
      '',
      'A small port of Omarchy by DHH. An emulated PC runs Linux, Arch Linux 32 binaries, Bash and the Omarchy CLI locally. The browser handles tiling and the bar in place of Hyprland and Quickshell.',
    ),
    el(
      'p',
      '',
      'The guest is offline. Files live in memory until you reload. Try “omarchy theme set everforest” in Terminal. Drag the monitor knobs to tune the image.',
    ),
    link('Omarchy on GitHub', external('GITHUB')),
    link('Original C64 edition', '#c64'),
  );
  const details = el('details');
  details.append(el('summary', '', 'Software credits'), el('pre', '', resources.licenses));
  box.append(details);
  return box;
}
function themes({ setTheme, resources, theme, wallpaper }) {
  const box = el('div', 'themes');
  const cycle = button('Cycle wallpaper', 'Image', wallpaper);
  cycle.append('Change wallpaper');
  box.append(cycle);
  for (const [name, colors] of Object.entries(resources.themes)) {
    const b = button(title(name), null, () => setTheme(name));
    b.append(title(name));
    if (name === theme) b.append(icon('Check'));
    const swatches = el('span', 'swatches');
    for (const key of ['background', 'red', 'yellow', 'green', 'blue', 'magenta', 'foreground']) {
      const swatch = el('span');
      swatch.style.backgroundColor = colors[key];
      swatches.append(swatch);
    }
    b.append(swatches);
    box.append(b);
  }
  return box;
}
export function appContent(id, ctx) {
  switch (id) {
    case 'terminal':
      return ctx.guest.pane;
    case 'files':
      return files(ctx.guest);
    case 'themes':
      return themes(ctx);
    case 'links':
      return links(ctx.open);
    case 'install':
      return install();
    case 'shortcuts':
      return shortcuts();
    case 'about':
      return about(ctx.resources);
    default:
      return article(documents[id.toUpperCase()]);
  }
}
