import {
  CornerDownLeft,
  Home,
  Move,
  ArrowDown,
  ArrowRight,
  ArrowLeftToLine,
  ArrowRightToLine,
  KeyboardOff,
  FolderCode,
  ArrowUp,
  FilePlus,
  Folder,
  FileText,
  ArrowLeft,
  Save,
  createElement,
  Keyboard,
  Maximize,
  Minimize,
  Power,
  X,
  Volume2,
  VolumeX,
  Palette,
  ArrowUpRight,
  LayoutGrid,
  ChevronRight,
  Search,
  Check,
  Image,
  Info,
  BookOpen,
  Terminal,
  Download,
  Globe,
  RotateCcw,
} from 'lucide';

const icons = {
  CornerDownLeft,
  Home,
  Move,
  ArrowDown,
  ArrowRight,
  ArrowLeftToLine,
  ArrowRightToLine,
  KeyboardOff,
  FolderCode,
  ArrowUp,
  FilePlus,
  Folder,
  FileText,
  ArrowLeft,
  Save,
  Keyboard,
  Maximize,
  Minimize,
  Power,
  X,
  Volume2,
  VolumeX,
  Palette,
  ArrowUpRight,
  LayoutGrid,
  ChevronRight,
  Search,
  Check,
  Image,
  Info,
  BookOpen,
  Terminal,
  Download,
  Globe,
  RotateCcw,
};
export function icon(name) {
  const svg = createElement(icons[name]);
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}
export function el(tag, classname = '', text = '') {
  const node = document.createElement(tag);
  node.className = classname;
  node.textContent = text;
  return node;
}
export function button(title, symbol, fn) {
  const b = el('button');
  b.title = title;
  b.setAttribute('aria-label', title);
  if (symbol) b.append(icon(symbol));
  b.onclick = fn;
  return b;
}
export function link(label, url) {
  const a = el('a', '', label);
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.append(icon('ArrowUpRight'));
  return a;
}
