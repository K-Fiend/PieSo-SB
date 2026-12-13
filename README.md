<div align="center">

<img src="assets/icon-source.png" alt="PieSo SB icon" width="112" height="112">

# PieSo SB

**A portable LAN soundboard for Windows.** Your PC is the deck, your phone is
the remote.

[![Latest release](https://img.shields.io/github/v/release/K-Fiend/PieSo-SB?style=flat-square)](https://github.com/K-Fiend/PieSo-SB/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-ccff3f?style=flat-square)](LICENSE.md)
[![Platform: Windows 10/11](https://img.shields.io/badge/platform-Windows%2010%2F11-0078d4?style=flat-square)](#requirements)
[![Node.js 26+](https://img.shields.io/badge/build-Node.js%2026%2B-339933?style=flat-square)](https://nodejs.org/)

[Download](#download) · [Quick start](#quick-start) · [Go Live](#go-live) ·
[Customize](#customizing-the-interface) · [Build](#building-from-source)

<img src="docs/screenshot.jpg" alt="The PieSo SB PC deck" width="800">

</div>

---

## Download

Get the latest build from the
**[Releases page](https://github.com/K-Fiend/PieSo-SB/releases/latest)**.

| Download | Best for | Notes |
| --- | --- | --- |
| **`PieSo-SB-Setup-2.0.0.exe`** | Most people | Installer with a custom install folder, Start Menu shortcut and optional desktop shortcut. No admin required by default. |
| **`PieSo-SB-win64.zip`** | USB sticks, portable use | Unzip the whole folder and run `PieSo SB.exe`. Nothing is installed. |
| **`SHA256SUMS.txt`** | Verifying downloads | Run `Get-FileHash .\PieSo-SB-Setup-2.0.0.exe -Algorithm SHA256` and compare. |

> Windows SmartScreen may warn because the exe is new and not code-signed.
> Choose **More info → Run anyway** if you trust the download. You can also build
> it yourself from source in a few minutes.

### Requirements

- Windows 10 or 11, 64-bit
- Chrome or Edge on the PC for audio output routing, mic recording and device
  selection (Firefox can play pads but cannot pick an output device)
- A phone on the same Wi-Fi for the remote
- Optional: [VB-Audio Virtual Cable](https://vb-audio.com/Cable/) to route audio
  into games or voice chat

No Node.js is needed to run the exe — the runtime and web UI are embedded.

---

## Quick start

### Installed

1. Run **`PieSo-SB-Setup-2.0.0.exe`**. Choose a folder you can write to
   (the default is `%LOCALAPPDATA%\Programs\PieSo SB`) and finish the wizard.
2. Launch **PieSo SB** from the Start Menu (or the desktop shortcut if selected).
   Your browser opens the PC deck.
3. Click once on the page so Chrome/Edge allows audio playback.
4. Click **● Go Live** on the PC deck. This enables LAN access and opens the QR
   panel. Scan the QR with your iPhone camera and choose **Add to Home Screen**.
5. Tap pads on the phone — the sound comes out of the PC.

### Portable

1. Unzip **`PieSo-SB-win64.zip`** somewhere writable: Desktop, Documents, a USB
   stick. Keep the whole folder together:
   `PieSo SB.exe`, `Sounds/`, `data/`, `config/`, `docs/`.
2. Double-click **`PieSo SB.exe`**.
3. Follow steps 3–5 above.

Closing the console window (or `Ctrl+C` if started from a terminal) stops the
server. The exe opens `http://localhost:4321` automatically; set
`PIESO_NO_OPEN=1` to skip that.

> **Windows Firewall:** the first time, allow **PieSo SB** through on **Private
> networks**. On public/guest Wi-Fi the app stays blocked and phones can't
> connect.

---

## Go Live

PieSo SB **does not accept phone connections by default**.

- The PC page always works at `http://localhost:4321` (loopback).
- Phones on the LAN get a friendly **“PieSo SB isn't live”** page until you press
  **Go Live** on the PC deck.
- **Go Live** switches LAN access on and opens the QR pairing panel in one click.
  Press it again to switch LAN access off; connected phone pages are told to
  refresh and new connections are refused.
- The **📱 Remote** button opens the pairing panel without changing the live
  state, and shows a Go Live shortcut while you're offline.
- Go Live can only be toggled from the PC (loopback), never from a phone.

---

## Persistence

Everything survives restarts, upgrades and moving the folder:

```text
PieSo SB/
  PieSo SB.exe          app + web UI + Node runtime embedded
  Sounds/               uploaded, recorded and generated audio
  data/state.json       pads, categories, volume, routing, live state
  config/ui.json        theme, text and layout (see docs/UI-JSON.md)
  docs/UI-JSON.md       full UI configuration reference
  README.md
  LICENSE
```

- Uploads go straight into **`Sounds/`**.
- Old `data/sounds/` files are copied into `Sounds/` automatically on first start.
- **The installer keeps `Sounds/`, `data/` and `config/ui.json` when you upgrade
  or uninstall**, so your board is not lost.
- Back up **`Sounds/` + `data/` + `config/`** to keep the board.
- To start fresh: stop PieSo SB, delete `data/state.json`, `config/ui.json`, and
  optionally the files in `Sounds/`.

---

## Adding sounds

- **＋ Sounds** on the deck, or drop audio files anywhere on the page.
- Formats: mp3, wav, m4a, ogg, webm, flac, aac — anything the browser can decode.
- Files are copied into `Sounds/`; the board updates instantly, even mid-playback.
- Choose a category before uploading, or leave it uncategorized.
- **Record from mic** records a clip and saves it as a pad (PC page only).
- 8 synth pads are generated on first run so you can test immediately.

## Editing pads

Click the pencil (**✎**) to enter edit mode, then:

- Tap a pad to edit — name, icon, color, category, volume, speed, loop, hotkey
- Drag pads to reorder (desktop) or use **Move left / right** in the editor
- **Hotkey** → click “Set key”, press a key. Pressing it on the PC triggers the pad
- Long-press any pad (phone or PC) to open the editor without entering edit mode
- `Esc` = stop everything. The corner **■** on a pad stops just that pad

Each click starts a new voice, so several pads can play at once. Loop pads toggle:
tap once to start, tap again to stop.

---

## Customizing the interface

The **🎨 Customize** button opens a three-tab editor:

- **Layout** — choose **PC deck** or **Phone remote** (they are independent).
  Change columns, row height, gap, max width and padding; select any widget
  (`brand`, `status`, `volume`, `stopAll`, `goLive`, `remote`, `routing`, `add`,
  `customize`, `banner`, `tabs`, `search`, `edit`, `board`, `footer`) and set its
  `x`, `y`, `w`, `h`, label, icon or hide it. **✥ Move widgets** turns the page
  into a snap grid: drag widgets to move, drag the green corner handle to resize.
  Collisions push the other widget down to the next row.
- **Theme** — colors, pad radius/icon/name sizes and font, with live preview.
- **JSON** — edit, import, download or reset the complete `config/ui.json`.

You can also edit **`config/ui.json`** in any text editor while PieSo SB runs;
valid changes appear on every connected device almost immediately. Invalid JSON
keeps the previous look and logs an error.

**Every key is documented in [`docs/UI-JSON.md`](docs/UI-JSON.md)** — colors,
text, per-device layouts, board sizing, long-press timing and `extraCss`, with a
complete worked example.

Layouts are stored as rows of grid columns: widgets are grouped by `y`, ordered
by `x`, and each spans `w` columns with a minimum height of `h` rows. The pad
board auto-expands with content. Hidden widgets keep their settings, so you can
hide the volume slider on the phone and keep it on the PC.

---

## VB-Audio Virtual Cable / using it in games

The board plays through normal browser audio. To send it into a game, Discord,
OBS, etc., route it to a virtual cable:

1. Install **VB-Audio Virtual Cable** from <https://vb-audio.com/Cable/> and reboot.
2. On the PC deck, open **🎛 Routing**.
3. Turn on **Virtual cable**, pick **`CABLE Input (VB-Audio Virtual Cable)`**, set
   its level, and click **Test routing**.
4. In the game / Discord / OBS, set the **microphone / audio input** to
   **`CABLE Output (VB-Audio Virtual Cable)`**.
5. Leave **Main output** on if you also want to hear the pads on your speakers.

Windows naming is confusing: you *send* audio to **CABLE Input** (a playback
device) and apps *record* it from **CABLE Output** (a recording device).

### What about my real microphone?

A game can only pick one input device. Options:

- **VoiceMeeter** (also by VB-Audio): send your real mic and the soundboard into
  separate strips, mix, and expose the mix as one virtual mic.
- Set the game to **CABLE Output** while using the board, and switch back for
  normal voice chat.
- In Windows Sound settings you can “Listen to this device” on the mic, but that
  plays your mic locally — it does not merge it into the cable. VoiceMeeter is the
  clean solution.

If you use VoiceMeeter, select its input strip (e.g. `VoiceMeeter Input`) in the
**Virtual cable** route instead of `CABLE Input`.

### Notes about routing

- Output routing uses `AudioContext.setSinkId()`, supported in **Chrome / Edge**.
  Firefox and Safari can't pick an output device.
- Device names are hidden by the browser until you grant mic permission; use
  **Enable device names** once (nothing is recorded).
- The PC page must be opened at `http://localhost:4321`, because device selection
  and mic recording need a secure context. The LAN URL is only for the phone.

---

## Building from source

### Requirements

- **Node.js 26+** (native `--build-sea` single-executable support)
- **PowerShell 5.1+** (included with Windows)
- **Inno Setup 6** only for the installer:
  `winget install -e --id JRSoftware.InnoSetup`
- `npm install` once to fetch `rcedit`, which embeds the icon and version
  metadata into the exe. There are **zero runtime dependencies**.

```powershell
git clone https://github.com/K-Fiend/PieSo-SB.git
cd pieso-sb
npm install

npm start                 # dev server: http://localhost:4321
npm run build             # dist\PieSo SB\
npm run build:zip         # ... plus dist\PieSo-SB-win64.zip
npm run build:installer   # ... plus dist\PieSo-SB-Setup-2.0.0.exe
npm run dist              # everything + dist\SHA256SUMS.txt
```

`Start PieSo SB.bat` is a double-click launcher for development.

```powershell
# optional environment variables
$env:PORT=4322; node server.js
$env:HOST='127.0.0.1'; node server.js
$env:PIESO_NO_OPEN=1; node server.js
```

The dev server serves `public/` from disk, so edits to `index.html`, `app.js`,
`styles.css` and `config/ui.json` show up on reload. In the built exe the UI is
embedded, but `config/ui.json`, `data/` and `Sounds/` stay external and editable.

### What the build does

1. collects every file in `public/` as a SEA asset
2. runs `node --build-sea` to produce `dist\PieSo SB\PieSo SB.exe`
3. embeds `assets/icon.ico` and version metadata with `rcedit`
4. writes the factory `config/ui.json`
5. copies `README.md`, `LICENSE` and `docs/UI-JSON.md`, and creates `Sounds/`
   and `data/`
6. optionally zips the folder

```
dist/PieSo SB/
  PieSo SB.exe
  Sounds/
  data/
  config/ui.json
  docs/UI-JSON.md
  README.md
  LICENSE
```

The installer adds Start Menu and optional desktop shortcuts, keeps a custom
install directory, and preserves user data on upgrade/uninstall. It is per-user
by default so the app can write its folders without admin rights.

### Replacing the icon

`assets/icon-source.png` is the source. To regenerate every icon size:

```powershell
npm run icons
```

This writes `assets/icon.ico`, `public/favicon.ico`,
`public/assets/icon-180.png`, `icon-192.png` and `icon-512.png`.

### Publishing a release

1. Replace the `K-Fiend/PieSo-SB` placeholder:

   ```powershell
   .\tools\set-repo.ps1 -Repo "yourname/pieso-sb"
   ```

2. Commit and push to GitHub.
3. Create a tag and push it:

   ```powershell
   git tag v2.0.0
   git push origin v2.0.0
   ```

4. The **Release** workflow builds the portable zip, installer and checksums on
   Windows and attaches them to the GitHub release. You can also build locally
   with `npm run dist`.

The repository ships without `.git` history, personal sounds, `data/state.json`
or a customised `config/ui.json` — `.gitignore` keeps those out.

---

## Troubleshooting

**No sound on the PC**
- Click once on the PC page — Chrome blocks audio until a user gesture. The
  banner at the top should disappear.
- Check that Routing has an enabled output. If “Audio output is off”, enable Main
  output.
- `Esc` stops everything; tap a pad again.

**Phone shows “PieSo SB isn't live”**
- Press **Go Live** on the PC deck, then refresh the phone page.
- The PC page must stay open; it is the player.

**Phone shows “PC offline”**
- The PC deck tab must stay open (that page is the player).
- Allow **PieSo SB** (or Node, in development) through Windows Firewall on
  Private networks.
- iPhone and PC must be on the same Wi-Fi; guest networks often isolate clients.
- Try the other URL listed in the Remote panel if the PC has several adapters
  (VPNs, Hyper-V, etc.).

**Phone can't scan the QR**
- Press Go Live, then type the URL from the Remote panel manually, e.g.
  `http://192.168.1.20:4321/remote`.

**A pad won't play / “Could not decode”**
- The format may not be supported by the PC browser. Convert to mp3 or wav.

**Port already in use**
- Close the other PieSo SB window, or start it on another port from Command
  Prompt in the PieSo SB folder:
  `set PORT=4322 && "PieSo SB.exe"`, then open `http://localhost:4322`.
- PowerShell equivalent: `$env:PORT=4322; .\PieSo SB.exe`.
- For development: `set PORT=4322 && node server.js`.

**Audio is delayed**
- Browser playback adds a few milliseconds; the network round-trip on Wi-Fi is the
  main factor. Wired Ethernet on the PC and 5 GHz Wi-Fi help.
- Virtual cable routing adds its own small buffer; tune buffer sizes in the
  game/voice app if available.

**I broke the UI with a bad config**
- Fix/delete `config/ui.json` and reload, or open **🎨 Customize → JSON → Reset
  all UI** (the app keeps the last good UI while the file is invalid).
- Delete `config/ui.json` while PieSo SB is stopped to regenerate defaults.

**Uninstall left my sounds behind**
- That is intentional. Delete the install folder (or just `Sounds/`, `data/` and
  `config/`) manually if you want them gone.

---

## Security

- **Go Live is off by default.** Until you turn it on, non-loopback requests get
  a `403` page; `localhost` still works. Turn it off when you're done.
- While live, anyone on the same LAN who knows the address can trigger pads,
  change pads/sounds and the UI. Don't expose PieSo SB to the internet, and don't
  run it on public Wi-Fi.
- Go Live itself is loopback-only; a phone cannot enable it.
- Uploaded files are stored uncompressed on disk in `Sounds/`. Only upload media
  you trust the browser to decode.

See [`SECURITY.md`](SECURITY.md) for private vulnerability reporting.

---

## Credits

- The QR code generator in `public/vendor/qrcode.js` is by Kazuhiko Arase, MIT
  licensed (<http://www.d-project.com/>).
- Built with Node.js single-executable applications.
- PieSo SB is not affiliated with VB-Audio or VoiceMeeter.

## License

[MIT](LICENSE) © 2026 PieSo SB contributors.
