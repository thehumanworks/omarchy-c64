import { button, el } from './widgets.js';

const encode = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
function decode(base64) {
  return new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)),
  );
}

export function fileChannel(send) {
  const pending = new Map();
  let id = 0;
  function request(action, path, contents = '') {
    return new Promise((resolve, reject) => {
      const key = String(++id);
      const timer = setTimeout(() => {
        pending.delete(key);
        reject(new Error('Guest timed out. Try again.'));
      }, 30000);
      pending.set(key, { resolve, reject, timer });
      send(`${action} ${key} ${encode(path)} ${encode(contents)}\n`);
    });
  }
  function accept(record) {
    const [, key, status, payload = ''] = record.split(' ');
    const job = pending.get(key);
    if (!job) return;
    pending.delete(key);
    clearTimeout(job.timer);
    if (status !== 'ok')
      return job.reject(new Error('Unavailable. Choose a text file up to 8 KiB.'));
    try {
      job.resolve(decode(payload));
    } catch {
      job.reject(new Error('Not a UTF-8 text file.'));
    }
  }
  return { request, accept };
}

export function files(guest) {
  const root = el('div', 'files');
  const tools = el('div', 'file-tools');
  const view = el('div', 'file-view');
  const notice = el('div', 'file-status', 'Connecting to the guest…');
  root.append(tools, view, notice);
  let dir = '/root';
  let revision = 0;
  async function run(operation) {
    const token = ++revision;
    notice.textContent = 'Working…';
    tools.inert = view.inert = true;
    try {
      await operation();
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      if (token === revision) tools.inert = view.inert = false;
    }
  }
  function folder(path) {
    return run(async () => {
      const data = await guest.request('list', path);
      dir = path;
      const entries = data.split('\0').filter(Boolean).sort();
      tools.replaceChildren(
        button('Home', 'Home', () => folder('/root')),
        button('Omarchy source', 'FolderCode', () => folder('/usr/share/omarchy')),
      );
      if (!['/root', '/usr/share/omarchy'].includes(path))
        tools.append(
          button('Parent', 'ArrowUp', () => folder(path.slice(0, path.lastIndexOf('/')))),
        );
      tools.append(button('Refresh', 'RotateCcw', () => folder(dir)));
      if (path.startsWith('/root')) tools.append(button('New file', 'FilePlus', create));
      view.replaceChildren();
      for (const row of entries) {
        const name = row.slice(1);
        const isDir = row[0] === 'd';
        const next = `${dir}/${name}`;
        const entry = button(name, isDir ? 'Folder' : 'FileText', () =>
          isDir ? folder(next) : edit(next),
        );
        entry.append(el('span', '', name));
        view.append(entry);
      }
      notice.textContent = path;
    });
  }
  function create() {
    const field = el('input');
    field.placeholder = 'File name';
    field.autocomplete = 'off';
    field.autocapitalize = 'off';
    field.spellcheck = false;
    field.enterKeyHint = 'done';
    field.setAttribute('autocorrect', 'off');
    field.setAttribute('aria-label', 'File name');
    function submit() {
      const name = field.value.trim();
      if (!/^[\w.-][\w .-]{0,80}$/.test(name) || ['.', '..'].includes(name)) {
        notice.textContent = 'Use letters, numbers, spaces, dots, dashes or underscores.';
        return;
      }
      const path = `${dir}/${name}`;
      run(async () => {
        await guest.request('new', path);
        await edit(path);
      });
    }
    field.onkeydown = (e) => {
      if (e.key === 'Enter') submit();
    };
    tools.replaceChildren(
      button('Cancel', 'X', () => folder(dir)),
      field,
      button('Create file', 'Check', submit),
    );
    field.focus({ preventScroll: true });
  }
  function edit(path) {
    return run(async () => {
      const text = await guest.request('read', path);
      const editor = el('textarea');
      editor.setAttribute('aria-label', path);
      editor.autocapitalize = 'off';
      editor.setAttribute('autocorrect', 'off');
      editor.spellcheck = false;
      editor.value = text;
      editor.readOnly = !path.startsWith('/root/') || text.includes('\0');
      const back = button('Back to folder', 'ArrowLeft', () => {
        if (!editor.hasAttribute('data-dirty') || window.confirm('Discard unsaved changes?'))
          folder(dir);
      });
      tools.replaceChildren(back, el('span', '', path.split('/').at(-1)));
      if (!editor.readOnly) {
        const save = button('Save file', 'Save', () => write(path, editor.value));
        save.append('Save');
        const dismiss = button('Hide keyboard', 'KeyboardOff', () => editor.blur());
        dismiss.className = 'dismiss-keyboard';
        // Keep the editor in place through the click on touch screens.
        dismiss.onpointerdown = (event) => event.preventDefault();
        tools.append(dismiss, save);
        editor.oninput = () => {
          editor.dataset.dirty = 'true';
          notice.textContent = 'Unsaved changes';
        };
        editor.onkeydown = (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            save.click();
          }
        };
      }
      notice.textContent = editor.readOnly ? 'Read only' : 'Changes last until reload';
      view.replaceChildren(editor);
    });
  }
  function write(path, text) {
    if (new TextEncoder().encode(text).length > 8192) {
      notice.textContent = 'File exceeds 8 KiB';
      return;
    }
    run(async () => {
      await guest.request('write', path, text);
      view.querySelector('textarea')?.removeAttribute('data-dirty');
      notice.textContent = `Saved to ${path}`;
    });
  }
  folder(dir);
  return root;
}
