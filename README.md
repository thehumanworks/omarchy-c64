# Omarchy on a Commodore 1702

Open `dist/index.html` after building. The camera moves from across the
room to the Commodore 1702 as a small Omarchy 4.0.1 port boots in a worker.
The screen is live from the first frame. Tap or press a key to move in
quickly. With reduced motion enabled, you start at the desk.

Everything ships in one HTML file and runs offline, even from `file://`.

![Omarchy desktop inside the 1702](test/e2e/__screenshots__/desktop.spec.js/desk.png)

Open **Terminal** and try these commands.

```sh
fastfetch
omarchy theme list
omarchy theme set gruvbox
omarchy theme color accent
echo "Hello from Bash" > hello.txt
omarchy launch files
```

The theme change runs Omarchy's own headless installer and updates the
desktop. Open `hello.txt` in Files, change it, save, then run `cat hello.txt`
in the terminal. Your files live in the guest until you reload.

Linux, Arch Linux 32 userland, Bash, fastfetch and a subset of Omarchy's CLI
run in v86. The browser supplies the tiling compositor, bar, launcher and
apps in place of Hyprland and Quickshell. The guest has no network,
persistent storage or package manager. Install links to the full PC image.

| Action               | Shortcut            |
| -------------------- | ------------------- |
| App launcher         | Alt + Space         |
| Terminal             | Alt + Enter         |
| Files                | Alt + E             |
| Themes and wallpaper | Alt + T and Alt + B |
| Switch workspace     | Alt + 1 through 5   |
| Zoom the monitor     | Alt + F             |
| Close focused window | Alt + W             |
| All shortcuts        | Alt + K             |

The Omarchy mark opens the launcher. The books open the manual, the
floppies open Install and the keyboard starts Terminal. Drag a dial or
use its arrow keys. The power switch suspends the guest. Use **Links →
C64 edition** or append `#c64` to visit the original BASIC interface with
its documents and touch rocker.

## The 17:02 from Seto

Click the train in the wallpaper or the ticket on the monitor. Follow it
through the window, then tap the screen or ticket to return. Escape brings
you straight back. Your workspace stays open. With reduced motion, the
ticket switches between two still views.

Try the desk lamp while you're away from the keyboard. Enable sound in the
top bar before departure to hear the platform chime and wheels.

## On a phone

Tap **Open launcher** to browse all eight apps. Tap **Search** to type.
In Terminal, swipe to read earlier output or tap the screen to type. The
keyboard button hides or reopens the keyboard. While you type, the active
app uses the space above the keyboard. Dismiss it to return to the room.

- Tap the four arrows for cursor keys, Home, End and Enter. Hold a direction
  to repeat. Up recalls the last command.
- Tap **Ctrl**, then a letter. Try **Ctrl** then **L** to clear the screen.
  **Ctrl+C** stops a running command. **Tab** completes names.
- On a narrow monitor, tap the other app's name in the title bar to switch
  between Terminal and a second app. The guest keeps running.

## Project

Based on [thehumanworks/omarchy-c64](https://github.com/thehumanworks/omarchy-c64)
at `83c7a03`. The original deployment and archived content remain separate
from the browser port. See [Guest build and distribution](guest/README.md)
for the component list, licensing and release preparation.

## Develop

For a quick build, use Node 22 or newer and run `npm ci && npm run build`.
The prebuilt guest is in `vendor/guest/`. You do not need a Linux build host
to work on the site. To run the browser checks, install Chromium with
`npx playwright install chromium`.

For the complete maintenance toolchain, with [mise](https://mise.jdx.dev) available:

```sh
mise install
mise run setup
npm run dev
```

Setup installs the toolchain's npm dependencies, Chromium and git hooks. The
development server rebuilds on changes and serves the page on port 8000.

```sh
npm run build   # produce dist/index.html
npm run check   # lint, format, unit/build tests, bundle and browser tests
```

See [Development](docs/DEVELOPMENT.md) for command details, applicable checks,
hooks and the proof standard. A successful dev-server start is not test proof.

## Contribute and navigate

- [Contributing](CONTRIBUTING.md): workflow for humans and AI agents, code
  quality, testing and changes that need source or visual evidence.
- [Agent instructions](AGENTS.md): the single entry point and task reading map.
- [Architecture](docs/ARCHITECTURE.md): layers, module map and the single-file
  build; read before changing `src/`.
- [Content](docs/CONTENT.md) and [Content sources](docs/CONTENT-SOURCES.md):
  snapshot editing, optional import commands and historical source provenance.
- [Debugging](docs/DEBUGGING.md): symptom-to-module map, focused checks and
  browser failure evidence.
- [Mobile controls](docs/MOBILE-CONTROLS.md): bezel artwork, projection and
  interaction verification.
- [Deployment](docs/DEPLOYMENT.md): Cloudflare Pages, previews, production,
  secrets and rollback. The Cloudflare project remains `omarchy-website`.

## Licensing

[`package.json`](package.json) marks this project `UNLICENSED`; this repository
does not include a project license grant. Vendored three.js carries its own MIT
license header; see [vendor/README.md](vendor/README.md) for its version and
upgrade process. Upstream content has separate attribution and licensing
considerations documented in [Content sources](docs/CONTENT-SOURCES.md).
