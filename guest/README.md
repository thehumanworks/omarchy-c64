# Omarchy browser guest

This directory builds the guest that runs behind the CRT. Ordinary site
development only needs the files in `vendor/guest/` and the locked npm modules.
The guest runs locally inside v86. There is no VM service, network relay,
shared host directory, package manager or persisted disk.

## Rebuild

On an x86-64 Linux machine, install Bash, GNU make, GCC with 32-bit code
generation, binutils, flex, bison, m4, bc, Perl, Python 3.11+, curl, Git,
GNU tar, cpio, gzip, zstd and xz. Use a fresh writable directory outside the
repository with about 3 GB free.

```sh
repo=$PWD
mkdir -p ../omarchy-guest-build
cd ../omarchy-guest-build
"$repo/guest/rebuild"
cd "$repo"
npm run check
```

Use `guest/rebuild --userspace` after changing the overlay. This skips kernel
compilation. The script caches downloads in the build directory, verifies
`SHA256SUMS` before unpacking and checks the Omarchy commit. Rolling mirrors
can prune packages. Keep the cache when preparing a release. If an artifact
expires, restore the exact package in `pkgs/` or deliberately update the pinned
version and hash, review its dependencies and retest. The hashes identify the
inputs used here. They do not replace a distribution signature check.

- [Linux 6.12.33](https://cdn.kernel.org/pub/linux/kernel/v6.x/linux-6.12.33.tar.xz)
  builds from tinyconfig with `guest/kernel`. Keep COMPAT_32BIT_TIME enabled
  for readline. Serial consoles and initramfs support are essential.
- [Arch Linux 32](https://archlinux32.org/) supplies the i686 binaries and
  libraries. The exact package filenames are in `SHA256SUMS`. `pack` copies
  selected files, including Bash, GNU sed and find, BusyBox and fastfetch.
- [Omarchy v4.0.1](https://github.com/omacom/omarchy/tree/13f18b2cb7286fb54f87daf571a031aa6af3d8f0)
  supplies the CLI dispatcher, Bash defaults, completion, theme tools,
  templates, hooks, palettes, configuration and marks under its MIT grant.
  The browser-specific commands live in `overlay/usr/share/omarchy/bin`.
  The theme adapter invokes the original installer in headless mode, then
  notifies the desktop and runs the user's theme-set hook. The package version
  adapter reads a pinned file because this image has no pacman database.
- [v86](https://github.com/copy/v86/tree/3d290f2) supplies the SeaBIOS image.
  npm supplies the corresponding emulator and WASM. The guest is allocated
  96 MiB. This build is for an isolated demo with a disposable root account.
  Do not connect it to host resources or use it to handle private information.

## Communication

`build/guest.mjs` embeds the worker, firmware, kernel, compressed cpio archive,
palettes and notices. The worker inflates the binaries and starts v86. COM1
is a UTF-8 serial terminal on ttyS0 with xterm.js handling ANSI sequences.
COM2 on ttyS1 carries size changes, theme events, desktop requests and file
operations. The shell signals readiness after its greeting so early keystrokes
are queued. The browser only dispatches known local actions. It never executes
guest output as JavaScript or opens arbitrary guest-supplied URLs.

Files reads text up to 8 KiB under /root and /usr/share/omarchy. Only the
home tree is writable through the editor. File data and paths use base64 and
the bridge never evaluates them as commands. The size limit bounds a single
line on the control channel. The guest shell can edit larger files directly.
The browser is the isolation boundary. Processes inside the guest share a
root account and may alter the files or send control records.

## Distribution

The output incorporates third-party binaries. Preserve the notices in
`vendor/guest/LICENSE`, About, and the guest's /usr/share/licenses. The kernel,
SeaBIOS, BusyBox, Bash, GNU tools, glibc and other libraries have separate
copyleft terms. Before public distribution, prepare the corresponding source
and notices for the actual shipped builds, including distribution patches
and build recipes, and review the existing C64 ROM, site copy and branding
permissions. This repository includes a guest rebuild recipe and pinned
binary inputs. It does not bundle a complete corresponding-source archive.
