# PieSo SB UI configuration (`config/ui.json`)

PieSo SB stores **everything about how the interface looks and where things sit** in
`config/ui.json`, next to `PieSo SB.exe`. You can:

- edit it in the app: **🎨 Customize → Layout / Theme / JSON**
- edit the file in any text editor while PieSo SB runs — valid changes apply instantly
- move the whole folder (exe + `config/` + `Sounds/` + `data/`) to another PC

The server never trusts the file blindly: on save and on reload every value is
clamped to a safe range, unknown keys are dropped, and strings are length-limited.
If the file contains invalid JSON, PieSo SB keeps the previous UI and logs the error.

> Tip: press **🎨 Customize → JSON → Download** to get a known-good copy before
> hand-editing.

---

## Top level

```json
{
  "version": 1,
  "theme": { ... },
  "text": { ... },
  "layout": { "deck": { ... }, "remote": { ... } },
  "board": { ... },
  "behavior": { ... },
  "extraCss": ""
}
```

| Key | Type | Effect |
| --- | --- | --- |
| `version` | number | Informational schema version. Currently `1`. |
| `theme` | object | Colors, sizes and font. See [theme](#theme). |
| `text` | object | All visible labels and empty-state copy. See [text](#text). |
| `layout` | object | Widget positions, **separately** for the PC deck and the phone remote. See [layout](#layout). |
| `board` | object | The pad board itself: columns, pad size and badges. See [board](#board). |
| `behavior` | object | Long-press timing, delete confirmation, audio unlock. See [behavior](#behavior). |
| `extraCss` | string | Raw CSS appended to the page (max 120 000 characters). See [extraCss](#extracss). |

---

## theme

Every color accepts any CSS color: `#ccff3f`, `rgb(204 255 63)`, `rgba(...)`, a
named color, or a CSS variable/function. `shadow` accepts a full `box-shadow`
value.

| Key | Type | Default | Effect |
| --- | --- | --- | --- |
| `bg` | CSS color | `#07080c` | Page background. Also updates the browser/phone theme-color. |
| `bg2` | CSS color | `#0b0d13` | Secondary background (modal gradients). |
| `panel` | CSS color | `#12151e` | Panels, floating bars, modal surfaces. |
| `panel2` | CSS color | `#171b26` | Raised panel / modal top. |
| `line` | CSS color | `rgba(255,255,255,.08)` | Hairlines, borders, dividers. |
| `line2` | CSS color | `rgba(255,255,255,.14)` | Stronger borders and hover outlines. |
| `text` | CSS color | `#eef1f8` | Primary text. |
| `muted` | CSS color | `#98a0b5` | Secondary text and icons. |
| `dim` | CSS color | `#6b7386` | Labels, placeholder text, hints. |
| `accent` | CSS color | `#ccff3f` | The main accent (the lime): active tabs, primary buttons, pad keys, sliders, selection. |
| `accentInk` | CSS color | `#0a0c10` | Text/icons drawn **on** the accent color. |
| `danger` | CSS color | `#ff4d6d` | Delete/destructive actions and the stopped status dot. |
| `info` | CSS color | `#4cc9f0` | Links and informational highlights. |
| `violet` | CSS color | `#8b7bff` | Background glow and fallback pad color. |
| `shadow` | box-shadow | `0 24px 60px -24px rgba(0,0,0,.95)` | Shadow under modals and the floating layout bar. |
| `radius` | number `0–60` | `17` | Corner radius of pads (px). |
| `padIconSize` | number `10–96` | `30` | Emoji/icon size on a pad (px). |
| `padNameSize` | number `8–32` | `11.5` | Pad name font size (px). |
| `font` | font-family | system UI stack | Font for the whole app. |

`panel`/`panel2` also feed the app's translucent surfaces; choose colors with
enough contrast when you change `text`.

---

## text

All strings are shown as plain text (no HTML), so `<` and `&` are safe.

| Key | Used for |
| --- | --- |
| `title` | Brand title, browser tab title (`"<title> — Soundboard"`, `"<title> Remote"`). |
| `deckSubtitle` | Small line under the brand on the PC deck. |
| `remoteSubtitle` | Small line under the brand on the phone remote. |
| `deckFooter` | Footer hint on the PC deck. |
| `remoteFooter` | Footer hint on the phone remote. |
| `version` | Right side of the footer. |
| `searchPlaceholder` | Placeholder inside the search box. |
| `emptyTitle` | Heading when the board has no sounds at all. |
| `emptyText` | Body text when the board has no sounds at all. |
| `emptySearchTitle` | Heading when a search/category filter matches nothing. |
| `emptySearchText` | Body text when a search/category filter matches nothing. |

Empty strings are allowed; `title` falls back to `PieSo SB` if empty.

---

## layout

`layout.deck` controls the PC page (`http://localhost:4321/`).
`layout.remote` controls the phone page (`http://<lan-ip>:4321/remote`).
They are completely independent — you can have a dense desktop deck and four
giant phone pads.

```json
"layout": {
  "deck": {
    "columns": 12,
    "rowHeight": 54,
    "gap": 10,
    "maxWidth": 1500,
    "padding": 16,
    "widgets": {
      "brand": { "x": 0, "y": 0, "w": 3, "h": 1, "hide": false, "label": "", "icon": "" }
    }
  },
  "remote": { ... }
}
```

| Key | Type | Range | Effect |
| --- | --- | --- | --- |
| `columns` | integer | `4–48` (deck/remote) | Number of invisible grid columns used by every row. More columns = finer placement. |
| `rowHeight` | integer | `24–140` | Height of one row unit in px. A widget's `h` multiplies this. |
| `gap` | integer | `0–48` | Gap between columns and between rows (px). |
| `maxWidth` | integer | `480–3200` | Maximum page width (px); the layout is centred beyond that. |
| `padding` | integer | `0–96` | Page padding around the layout (px). |
| `widgets` | object | — | The 15 movable pieces. See below. |

### How positions work

- Widgets are grouped into **rows by `y`**. Rows are sorted from smallest `y` to
  largest, so `y` is the vertical order of a widget, not an absolute pixel.
- Inside a row, widgets are sorted by `x`. `x` and `w` are measured in grid
  **columns** (0-based `x`, `w ≥ 1`).
- `h` sets the widget's **minimum height in row units** (`h × rowHeight`). A row
  grows to the tallest widget in it. The pad board then grows further with its
  content.
- Widgets with `hide: true` are removed from the page but keep their settings,
  so you can hide the volume slider on the phone and still have it on the PC.
- The in-app editor resolves collisions: if you drop a widget on top of another
  one in the same row, the other widget is pushed down to the next free row.
  Hand-edited JSON is not collision-checked — keep overlapping `x` values on
  different `y` rows.

### Widget keys

| Key | Widget | Notes |
| --- | --- | --- |
| `brand` | Logo + title + subtitle | `label` replaces the title, `icon` replaces the logo character (empty = the PieSo SB app icon). |
| `status` | Connection pill | Shows live / standby / offline. `label` becomes its tooltip. |
| `volume` | Mute button + master slider | Shared master volume; independent of pad volume. |
| `stopAll` | “Stop all” button | Stops every voice on the PC. `label`/`icon` supported. |
| `goLive` | Go Live toggle | Opens the LAN and shows the QR panel when switched on. `label`/`icon` supported. |
| `remote` | Remote / QR button | Opens the phone pairing panel. `label`/`icon` supported. |
| `routing` | VB-Cable routing button | PC only by default. `label`/`icon` supported. |
| `add` | Add sounds button | Uploads + mic recorder. PC only by default. `label`/`icon` supported. |
| `customize` | Customize button | Opens the layout/theme/JSON editor. `label`/`icon` supported. |
| `banner` | Audio-unlock banner | “Click to enable audio”. `label` replaces its text. |
| `tabs` | Category tabs | “All”, categories, and the ＋ manage button. |
| `search` | Search field | `label` replaces the placeholder. |
| `edit` | Edit-mode pencil | Enter edit mode to reorder pads. `icon` replaces the pencil. |
| `board` | The pad grid | Auto-expands; `h` is only a minimum. |
| `footer` | Footer hint + version | `label` replaces the hint. |

Each widget entry:

| Field | Type | Meaning |
| --- | --- | --- |
| `x` | integer | Column where the widget starts (`0` = first column). Clamped so `x + w ≤ columns`. |
| `y` | integer | Row number. Rows are sorted by this value. Higher = lower on the page. |
| `w` | integer | Width in grid columns (`1 … columns`). |
| `h` | integer | Minimum height in row units (`1–60`). |
| `hide` | boolean | Hide this widget on this device only. Settings are preserved. |
| `label` | string ≤ 40 chars | Optional text override; empty = the built-in label. |
| `icon` | string ≤ 8 chars | Optional emoji/character override; empty = the built-in icon (for `brand`, the PieSo SB app icon). |

**Go Live label:** when a `label` override is set on `goLive`, it is used both
when live and when off. Without an override the button shows `Go Live` and then
`Live`.

### Default phone layout

The remote starts with `columns: 6` and hides the PC-only widgets
(`goLive`, `remote`, `routing`, `add`). Everything else is stacked: brand +
status, volume, banner, tabs + edit + customize, search, board, stop, footer.

---

## board

Controls the pad grid itself (not the layout around it).

| Key | Type | Range / values | Effect |
| --- | --- | --- | --- |
| `columns` | `"auto"` or integer | `1–12` | `auto` fills as many pads as fit. A number forces exactly that many equal columns. |
| `minWidth` | integer | `60–420` | Minimum pad width in px used by `auto`. Bigger = fewer, chunkier pads. |
| `gap` | integer | `0–60` | Gap between pads in px. |
| `showIcons` | boolean | — | Show/hide pad emoji/icons. |
| `showNames` | boolean | — | Show/hide pad names. |
| `showHotkeys` | boolean | — | Show/hide the hotkey badge on pads. |
| `showLoopBadge` | boolean | — | Show/hide the ∞ loop badge. |

The board always fills its row and expands downward with the number of pads.

---

## behavior

| Key | Type | Range | Effect |
| --- | --- | --- | --- |
| `longPressMs` | integer | `200–2000` | How long you must press a pad before its editor opens (phone and PC). |
| `confirmDelete` | boolean | — | `true` asks before deleting a pad; `false` deletes immediately. |
| `autoEnableAudio` | boolean | — | `true` resumes audio on the first click/keypress anywhere on the PC page. `false` only resumes via the audio banner / Routing. |

---

## extraCss

A raw CSS string appended after the built-in stylesheet. Use it for anything the
forms do not cover:

```json
"extraCss": ".pad { text-shadow: 0 0 18px currentColor; }\n.pad-name { letter-spacing: .08em; }"
```

Because it is applied on both the PC and the phone, keep selectors general or
scope them with `body.is-remote` (phone) / `body:not(.is-remote)` (PC).
This is CSS, not JavaScript; `<script>` tags are not executed.

---

## Editing in the app

1. Click **🎨 Customize**.
2. **Layout** tab:
   - choose **🖥 PC deck** or **📱 Phone remote**
   - change columns / row height / gap / max width / padding
   - pick a widget in the inspector to change `x`, `y`, `w`, `h`, label, icon or hide it
   - click **✥ Move widgets** to drag directly on the page and drag the green
     corner handle to resize; **Done** exits. **Reset** restores that device's
     default layout.
3. **Theme** tab: color pickers + text fields preview live. **Reset theme** only
   resets colors/sizes/font, not layout or text.
4. **JSON** tab: edit the whole file, **Apply JSON**, **Reload from server**,
   **Download**, **Import file**, or **Reset all UI**.
5. Changes save automatically (about a third of a second after you stop typing)
   and every connected page updates immediately.

## HTTP API (advanced)

| Request | Effect |
| --- | --- |
| `GET /api/ui` | `{ ui, defaults }` — current config and factory defaults. |
| `PUT`/`POST /api/ui` | Body `{ "ui": { ... } }` (or the config object directly). Validates, writes `config/ui.json`, broadcasts. |
| `POST /api/ui/reset` | Restore the factory UI. |
| `POST /api/live` | Body `{ "live": true/false }`. **Loopback only.** |
| `GET /api/info` | Port, LAN URLs, hostname and `live` state. |

---

## Worked example

A compact, high-contrast deck with a 10-column grid and a phone layout that keeps
only the essentials:

```json
{
  "version": 1,
  "theme": {
    "bg": "#05060a",
    "bg2": "#0a0c12",
    "panel": "#111420",
    "panel2": "#171b2a",
    "line": "rgba(255,255,255,.09)",
    "line2": "rgba(255,255,255,.16)",
    "text": "#f4f6ff",
    "muted": "#9aa3bd",
    "dim": "#6c7590",
    "accent": "#ffd60a",
    "accentInk": "#141000",
    "danger": "#ff4d6d",
    "info": "#4cc9f0",
    "violet": "#8b7bff",
    "shadow": "0 24px 60px -24px rgba(0,0,0,.95)",
    "radius": 12,
    "padIconSize": 34,
    "padNameSize": 12,
    "font": "Inter, 'Segoe UI', sans-serif"
  },
  "text": {
    "title": "BOOTH",
    "deckSubtitle": "studio deck",
    "remoteSubtitle": "handheld",
    "deckFooter": "Tap to fire · Esc kills all",
    "remoteFooter": "Tap to fire",
    "version": "BOOTH v1",
    "searchPlaceholder": "Find a sound…",
    "emptyTitle": "Silence",
    "emptyText": "Add a sound on the PC.",
    "emptySearchTitle": "Nothing found",
    "emptySearchText": "Try another word."
  },
  "layout": {
    "deck": {
      "columns": 10,
      "rowHeight": 56,
      "gap": 8,
      "maxWidth": 1400,
      "padding": 14,
      "widgets": {
        "brand": { "x": 0, "y": 0, "w": 4, "h": 1, "hide": false, "label": "", "icon": "" },
        "status": { "x": 4, "y": 0, "w": 2, "h": 1, "hide": false, "label": "", "icon": "" },
        "volume": { "x": 6, "y": 0, "w": 4, "h": 1, "hide": false, "label": "", "icon": "" },
        "goLive": { "x": 0, "y": 1, "w": 2, "h": 1, "hide": false, "label": "", "icon": "" },
        "remote": { "x": 2, "y": 1, "w": 2, "h": 1, "hide": false, "label": "", "icon": "" },
        "routing": { "x": 4, "y": 1, "w": 2, "h": 1, "hide": false, "label": "", "icon": "" },
        "add": { "x": 6, "y": 1, "w": 2, "h": 1, "hide": false, "label": "", "icon": "" },
        "stopAll": { "x": 8, "y": 1, "w": 2, "h": 1, "hide": false, "label": "", "icon": "" },
        "customize": { "x": 0, "y": 2, "w": 1, "h": 1, "hide": false, "label": "", "icon": "" },
        "banner": { "x": 1, "y": 2, "w": 9, "h": 1, "hide": false, "label": "", "icon": "" },
        "tabs": { "x": 0, "y": 3, "w": 8, "h": 1, "hide": false, "label": "", "icon": "" },
        "search": { "x": 8, "y": 3, "w": 2, "h": 1, "hide": false, "label": "", "icon": "" },
        "edit": { "x": 0, "y": 3, "w": 1, "h": 1, "hide": true, "label": "", "icon": "" },
        "board": { "x": 0, "y": 4, "w": 10, "h": 3, "hide": false, "label": "", "icon": "" },
        "footer": { "x": 0, "y": 12, "w": 10, "h": 1, "hide": false, "label": "", "icon": "" }
      }
    },
    "remote": {
      "columns": 4,
      "rowHeight": 60,
      "gap": 10,
      "maxWidth": 900,
      "padding": 12,
      "widgets": {
        "brand": { "x": 0, "y": 0, "w": 3, "h": 1, "hide": false, "label": "", "icon": "" },
        "status": { "x": 3, "y": 0, "w": 1, "h": 1, "hide": false, "label": "", "icon": "" },
        "volume": { "x": 0, "y": 1, "w": 4, "h": 1, "hide": false, "label": "", "icon": "" },
        "banner": { "x": 0, "y": 2, "w": 4, "h": 1, "hide": true, "label": "", "icon": "" },
        "tabs": { "x": 0, "y": 2, "w": 4, "h": 1, "hide": false, "label": "", "icon": "" },
        "search": { "x": 0, "y": 3, "w": 4, "h": 1, "hide": false, "label": "", "icon": "" },
        "board": { "x": 0, "y": 4, "w": 4, "h": 5, "hide": false, "label": "", "icon": "" },
        "stopAll": { "x": 0, "y": 10, "w": 4, "h": 1, "hide": false, "label": "KILL", "icon": "✖" },
        "footer": { "x": 0, "y": 11, "w": 4, "h": 1, "hide": false, "label": "", "icon": "" },
        "edit": { "x": 0, "y": 12, "w": 1, "h": 1, "hide": true, "label": "", "icon": "" },
        "customize": { "x": 1, "y": 12, "w": 1, "h": 1, "hide": true, "label": "", "icon": "" },
        "goLive": { "x": 2, "y": 12, "w": 1, "h": 1, "hide": true, "label": "", "icon": "" },
        "remote": { "x": 3, "y": 12, "w": 1, "h": 1, "hide": true, "label": "", "icon": "" },
        "routing": { "x": 0, "y": 13, "w": 1, "h": 1, "hide": true, "label": "", "icon": "" },
        "add": { "x": 1, "y": 13, "w": 1, "h": 1, "hide": true, "label": "", "icon": "" }
      }
    }
  },
  "board": {
    "columns": "auto",
    "minWidth": 140,
    "gap": 10,
    "showIcons": true,
    "showNames": true,
    "showHotkeys": false,
    "showLoopBadge": true
  },
  "behavior": {
    "longPressMs": 400,
    "confirmDelete": true,
    "autoEnableAudio": true
  },
  "extraCss": ".pad { border-width: 2px; }"
}
```

Notes on the example:

- `edit` hidden on the deck leaves a gap in row 3; that is fine.
- `footer` uses `y: 12`, well below the board's `y: 4`; only the order matters,
  so it still renders at the bottom.
- Every widget key must exist if you hand-write a layout. Missing keys fall back
  to the defaults on the server, but including all 15 keeps the file
  predictable.

---

## Backup and reset

- **Backup:** copy `config/ui.json` (or use **Download**). `data/state.json`
  holds pads/settings; `Sounds/` holds audio files.
- **Reset one device's layout:** Customize → Layout → **Reset layout**.
- **Reset everything visual:** Customize → JSON → **Reset all UI**. This does
  **not** touch pads, audio or routing.
- **Start from scratch:** stop PieSo SB, delete `config/ui.json`, start again.
