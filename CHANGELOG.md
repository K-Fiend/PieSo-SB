# Changelog

All notable changes to PieSo SB are documented here. The format loosely follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [2.0.0] — 2026-12-13

### Added

- Portable single-file Windows build (`PieSo SB.exe`) using Node 26's native
  `--build-sea`; the whole web UI and runtime are embedded.
- Persistent sound storage in `Sounds/`, separate from pad metadata in
  `data/state.json`.
- Fully JSON-driven interface in `config/ui.json`: theme, text, board, behavior,
  `extraCss`, and independent PC deck / phone remote widget layouts.
- In-app **Customize** editor: drag/resize widgets on a snap grid, collision
  handling, inspector, theme controls, JSON editor, import/download/reset.
- **Go Live** switch that gates phone access to the LAN (off by default) and
  opens the QR pairing panel in one click.
- QR pairing panel and dedicated phone remote page.
- Live reload when `config/ui.json` is edited by hand; invalid JSON is rejected
  without breaking the running UI.
- `docs/UI-JSON.md` reference covering every configuration field.
- PieSo SB icon set, embedded exe icon, version metadata, favicon, PWA manifest
  and iOS home-screen icon.
- Windows installer (Inno Setup) with a custom install directory, Start Menu
  shortcut, optional desktop shortcut, and data-preserving upgrades.
- Portable zip, SHA-256 checksums, and a GitHub release workflow.

### Changed

- Renamed the project from PADBOX to **PieSo SB**.
- Sounds are stored in `Sounds/`; legacy `data/sounds/` folders are migrated on
  first start.
- The exe auto-opens `http://localhost:4321` after it starts. Set
  `PIESO_NO_OPEN=1` to skip this.

### Security

- Phone/LAN access is denied with `403` until Go Live is enabled from the PC
  (loopback). Go Live can only be toggled from the PC.
