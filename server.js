'use strict';

/**
 * PieSo SB — LAN soundboard server (zero dependencies).
 * Serves the web UI, stores sounds on disk, and relays commands over SSE.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

/* Single-executable detection: when built with Node SEA, everything lives
   next to PieSo SB.exe (Sounds/, data/, config/), while the web UI is
   embedded. */
let sea = null;
try {
  const candidate = require('node:sea');
  if (candidate && typeof candidate.isSea === 'function' && candidate.isSea()) sea = candidate;
} catch {
  sea = null;
}
const IS_SEA = !!sea;

const ROOT = IS_SEA ? path.dirname(process.execPath) : __dirname;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const SOUND_DIR = path.join(ROOT, 'Sounds');
const LEGACY_SOUND_DIR = path.join(ROOT, 'data', 'sounds');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const CONFIG_DIR = path.join(ROOT, 'config');
const UI_FILE = path.join(CONFIG_DIR, 'ui.json');
const PORT = Number(process.env.PORT) || 4321;
const HOST = process.env.HOST || '0.0.0.0';
const MAX_UPLOAD = 64 * 1024 * 1024;

fs.mkdirSync(SOUND_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(CONFIG_DIR, { recursive: true });

const COLORS = ['#ff4d6d', '#ff9f1c', '#ffd60a', '#2ec4b6', '#4cc9f0', '#7b61ff', '#f72585', '#39ff88', '#ff7b00', '#00d4ff'];
const HOTKEY_POOL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'z', 'x', 'c', 'v', 'b', 'n', 'm'];

const DEFAULT_ROUTES = [
  { key: 'main', label: 'Speakers', kind: 'main', deviceId: '', gain: 1, enabled: true },
  { key: 'cable', label: 'Virtual cable', kind: 'cable', deviceId: '', gain: 1, enabled: false }
];

/* ------------------------------- UI config -------------------------------- */

/* Every key here is documented in docs/UI-JSON.md. normalizeUi() keeps the file
   safe to hand-edit: unknown keys are dropped, numbers are clamped, strings are
   length-limited. Missing values fall back to these defaults. */

const UI_WIDGET_KEYS = [
  'brand', 'status', 'volume', 'stopAll',
  'goLive', 'remote', 'routing', 'add', 'customize',
  'banner', 'tabs', 'search', 'edit', 'board', 'footer'
];

const UI_THEME_STRINGS = [
  'bg', 'bg2', 'panel', 'panel2', 'line', 'line2', 'text', 'muted', 'dim',
  'accent', 'accentInk', 'danger', 'info', 'violet', 'shadow', 'font'
];
const UI_THEME_NUMBERS = {
  radius: [0, 60],
  padIconSize: [10, 96],
  padNameSize: [8, 32]
};

const UI_TEXT_KEYS = [
  'title', 'deckSubtitle', 'remoteSubtitle', 'deckFooter', 'remoteFooter',
  'version', 'searchPlaceholder', 'emptyTitle', 'emptyText',
  'emptySearchTitle', 'emptySearchText'
];

const UI_BEHAVIOR = {
  longPressMs: 520,
  confirmDelete: true,
  autoEnableAudio: true
};

function widget(x, y, w, h, extra = {}) {
  return { x, y, w, h, hide: false, label: '', icon: '', ...extra };
}

function defaultUi() {
  return {
    version: 1,
    theme: {
      bg: '#07080c',
      bg2: '#0b0d13',
      panel: '#12151e',
      panel2: '#171b26',
      line: 'rgba(255, 255, 255, 0.08)',
      line2: 'rgba(255, 255, 255, 0.14)',
      text: '#eef1f8',
      muted: '#98a0b5',
      dim: '#6b7386',
      accent: '#ccff3f',
      accentInk: '#0a0c10',
      danger: '#ff4d6d',
      info: '#4cc9f0',
      violet: '#8b7bff',
      shadow: '0 24px 60px -24px rgba(0, 0, 0, 0.95)',
      radius: 17,
      padIconSize: 30,
      padNameSize: 11.5,
      font: '-apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, Helvetica, Arial, sans-serif'
    },
    text: {
      title: 'PieSo SB',
      deckSubtitle: 'PC deck',
      remoteSubtitle: 'iPhone remote',
      deckFooter: 'Tap a pad to play · Long-press a pad to edit · Esc stops everything',
      remoteFooter: 'Tap a pad to play · Long-press a pad to edit',
      version: 'PieSo SB v2 · LAN remote + VB-Cable routing',
      searchPlaceholder: 'Search pads…',
      emptyTitle: 'No pads here yet',
      emptyText: "Add sounds from this PC — they appear instantly, even while you're playing.",
      emptySearchTitle: 'No pads match',
      emptySearchText: 'Try a different search or category.'
    },
    layout: {
      deck: {
        columns: 12,
        rowHeight: 54,
        gap: 10,
        maxWidth: 1500,
        padding: 16,
        widgets: {
          brand: widget(0, 0, 3, 1),
          status: widget(3, 0, 2, 1),
          volume: widget(5, 0, 3, 1),
          goLive: widget(8, 0, 1, 1),
          remote: widget(9, 0, 1, 1),
          routing: widget(10, 0, 1, 1),
          add: widget(11, 0, 1, 1),
          stopAll: widget(0, 1, 2, 1),
          customize: widget(2, 1, 1, 1),
          banner: widget(3, 1, 9, 1),
          tabs: widget(0, 2, 8, 1),
          search: widget(8, 2, 3, 1),
          edit: widget(11, 2, 1, 1),
          board: widget(0, 3, 12, 3),
          footer: widget(0, 4, 12, 1)
        }
      },
      remote: {
        columns: 6,
        rowHeight: 52,
        gap: 10,
        maxWidth: 900,
        padding: 12,
        widgets: {
          brand: widget(0, 0, 4, 1),
          status: widget(4, 0, 2, 1),
          volume: widget(0, 1, 6, 1),
          banner: widget(0, 2, 6, 1),
          tabs: widget(0, 3, 4, 1),
          edit: widget(4, 3, 1, 1),
          customize: widget(5, 3, 1, 1),
          search: widget(0, 4, 6, 1),
          board: widget(0, 5, 6, 4),
          stopAll: widget(0, 6, 6, 1),
          footer: widget(0, 7, 6, 1),
          goLive: widget(0, 8, 1, 1, { hide: true }),
          remote: widget(1, 8, 1, 1, { hide: true }),
          routing: widget(2, 8, 1, 1, { hide: true }),
          add: widget(3, 8, 1, 1, { hide: true })
        }
      }
    },
    board: {
      columns: 'auto',
      minWidth: 120,
      gap: 12,
      showIcons: true,
      showNames: true,
      showHotkeys: true,
      showLoopBadge: true
    },
    behavior: { ...UI_BEHAVIOR },
    extraCss: ''
  };
}

function sanitizeWidget(input, fallback, columns) {
  const out = { ...fallback };
  if (!input || typeof input !== 'object') return out;
  const int = (value, min, max, def) => (Number.isFinite(+value) ? clamp(Math.round(+value), min, max) : def);
  out.x = int(input.x, 0, Math.max(0, columns - 1), fallback.x);
  out.y = int(input.y, 0, 200, fallback.y);
  out.w = int(input.w, 1, columns, fallback.w);
  if (out.x + out.w > columns) out.x = Math.max(0, columns - out.w);
  out.h = int(input.h, 1, 60, fallback.h);
  out.hide = !!input.hide;
  if ('label' in input) out.label = String(input.label || '').slice(0, 40);
  if ('icon' in input) out.icon = String(input.icon || '').slice(0, 8);
  return out;
}

function sanitizeLayout(input, fallback) {
  const out = {
    columns: Number.isFinite(+input?.columns) ? clamp(Math.round(+input.columns), 4, 48) : fallback.columns,
    rowHeight: Number.isFinite(+input?.rowHeight) ? clamp(Math.round(+input.rowHeight), 24, 140) : fallback.rowHeight,
    gap: Number.isFinite(+input?.gap) ? clamp(Math.round(+input.gap), 0, 48) : fallback.gap,
    maxWidth: Number.isFinite(+input?.maxWidth) ? clamp(Math.round(+input.maxWidth), 480, 3200) : fallback.maxWidth,
    padding: Number.isFinite(+input?.padding) ? clamp(Math.round(+input.padding), 0, 96) : fallback.padding,
    widgets: {}
  };
  const given = input && typeof input.widgets === 'object' ? input.widgets : {};
  for (const key of UI_WIDGET_KEYS) {
    out.widgets[key] = sanitizeWidget(given[key], fallback.widgets[key], out.columns);
  }
  return out;
}

function normalizeUi(input) {
  const base = defaultUi();
  if (!input || typeof input !== 'object') return base;

  for (const key of UI_THEME_STRINGS) {
    const value = input.theme && input.theme[key];
    if (typeof value === 'string' && value.trim()) base.theme[key] = value.trim().slice(0, 220);
  }
  for (const [key, range] of Object.entries(UI_THEME_NUMBERS)) {
    const value = input.theme && input.theme[key];
    if (Number.isFinite(+value)) base.theme[key] = clamp(+value, range[0], range[1]);
  }
  for (const key of UI_TEXT_KEYS) {
    const value = input.text && input.text[key];
    if (typeof value === 'string') base.text[key] = value.slice(0, 200);
  }
  base.layout.deck = sanitizeLayout(input.layout && input.layout.deck, base.layout.deck);
  base.layout.remote = sanitizeLayout(input.layout && input.layout.remote, base.layout.remote);

  const board = input.board && typeof input.board === 'object' ? input.board : {};
  if (board.columns === 'auto' || board.columns === undefined) base.board.columns = 'auto';
  else if (Number.isFinite(+board.columns)) base.board.columns = clamp(Math.round(+board.columns), 1, 12);
  if (Number.isFinite(+board.minWidth)) base.board.minWidth = clamp(Math.round(+board.minWidth), 60, 420);
  if (Number.isFinite(+board.gap)) base.board.gap = clamp(Math.round(+board.gap), 0, 60);
  for (const flag of ['showIcons', 'showNames', 'showHotkeys', 'showLoopBadge']) {
    if (flag in board) base.board[flag] = !!board[flag];
  }

  const behavior = input.behavior && typeof input.behavior === 'object' ? input.behavior : {};
  if (Number.isFinite(+behavior.longPressMs)) base.behavior.longPressMs = clamp(Math.round(+behavior.longPressMs), 200, 2000);
  if ('confirmDelete' in behavior) base.behavior.confirmDelete = !!behavior.confirmDelete;
  if ('autoEnableAudio' in behavior) base.behavior.autoEnableAudio = !!behavior.autoEnableAudio;

  if (typeof input.extraCss === 'string') base.extraCss = input.extraCss.slice(0, 120000);
  return base;
}

function loadUi() {
  try {
    const raw = fs.readFileSync(UI_FILE, 'utf8');
    return normalizeUi(JSON.parse(raw));
  } catch {
    return defaultUi();
  }
}

function writeUi(ui) {
  try {
    fs.writeFileSync(UI_FILE, JSON.stringify(ui, null, 2));
  } catch (err) {
    console.error('Failed to write config/ui.json:', err.message);
  }
}

let ui = loadUi();
if (!fs.existsSync(UI_FILE)) writeUi(ui);


/* -------------------------------- helpers -------------------------------- */

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let overflow = false;
    const chunks = [];
    req.on('data', (chunk) => {
      if (overflow) return;
      size += chunk.length;
      if (size > limit) {
        overflow = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (overflow) reject(Object.assign(new Error('Upload too large (max 64 MB)'), { status: 413 }));
      else resolve(Buffer.concat(chunks));
    });
    req.on('error', reject);
  });
}

async function readJson(req, limit = 512 * 1024) {
  const buf = await readBody(req, limit);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON body'), { status: 400 });
  }
}

/* --------------------------------- state --------------------------------- */

/* Build helper: dump the factory UI config without starting the server. */
if (process.argv.includes('--print-default-ui')) {
  process.stdout.write(JSON.stringify(defaultUi(), null, 2) + '\n');
  process.exit(0);
}

let state = loadState();
let activity = { playing: [], at: 0 };
let persistTimer = null;
const clients = new Set();

function defaultState() {
  return {
    version: 1,
    categories: ['SFX', 'Music', 'Voice'],
    settings: {
      masterVolume: 0.85,
      live: false,
      routes: DEFAULT_ROUTES.map((r) => ({ ...r }))
    },
    sounds: []
  };
}

function loadState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.sounds)) throw new Error('bad state');
    return normalizeState(parsed);
  } catch {
    return null;
  }
}

function normalizeState(input) {
  const out = defaultState();
  if (Array.isArray(input.categories)) {
    out.categories = input.categories
      .filter((c) => typeof c === 'string')
      .map((c) => c.trim().slice(0, 40))
      .filter(Boolean);
  }
  if (input.settings && typeof input.settings === 'object') {
    const mv = Number(input.settings.masterVolume);
    out.settings.masterVolume = Number.isFinite(mv) ? clamp(mv, 0, 1.5) : 0.85;
    out.settings.live = !!input.settings.live;
    if (Array.isArray(input.settings.routes)) out.settings.routes = sanitizeRoutes(input.settings.routes);
  }
  if (Array.isArray(input.sounds)) {
    out.sounds = input.sounds
      .filter((s) => s && typeof s === 'object' && s.id && s.file)
      .map(normalizeSound)
      .sort((a, b) => a.order - b.order)
      .map((s, i) => ({ ...s, order: i }));
  }
  return out;
}

function sanitizeRoutes(routes) {
  const base = DEFAULT_ROUTES.map((r) => ({ ...r }));
  for (const r of routes) {
    if (!r || typeof r !== 'object') continue;
    const idx = base.findIndex((b) => b.key === r.key);
    if (idx < 0) continue;
    base[idx] = {
      ...base[idx],
      deviceId: typeof r.deviceId === 'string' ? r.deviceId.slice(0, 300) : '',
      gain: Number.isFinite(+r.gain) ? clamp(+r.gain, 0, 1.5) : 1,
      enabled: !!r.enabled
    };
  }
  return base;
}

function normalizeSound(s, i = 0) {
  return {
    id: String(s.id),
    name: String(s.name || 'Untitled').slice(0, 60),
    file: path.basename(String(s.file)),
    mime: String(s.mime || ''),
    category: String(s.category || '').slice(0, 40),
    color: /^#[0-9a-f]{6}$/i.test(s.color || '') ? s.color.toLowerCase() : COLORS[i % COLORS.length],
    icon: String(s.icon || '🔊').slice(0, 8),
    volume: Number.isFinite(+s.volume) ? clamp(+s.volume, 0, 2) : 1,
    speed: Number.isFinite(+s.speed) ? clamp(+s.speed, 0.5, 2) : 1,
    loop: !!s.loop,
    hotkey: String(s.hotkey || '').slice(0, 12),
    order: Number.isFinite(+s.order) ? +s.order : i,
    createdAt: Number(s.createdAt) || Date.now()
  };
}

function persistSoon() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(persistNow, 60);
}

function persistNow() {
  clearTimeout(persistTimer);
  try {
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, STATE_FILE);
  } catch (err) {
    console.error('Failed to save state:', err.message);
  }
}

/* ------------------------------ seed sounds ------------------------------ */

const SR = 44100;

function wavFromMono(samples, sampleRate = SR) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = clamp(samples[i], -1, 1);
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  return buf;
}

function synth(kind, dur) {
  const n = Math.floor(SR * dur);
  const out = new Float32Array(n);
  let ph = 0;
  let ph2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let v = 0;
    if (kind === 'horn') {
      const vib = 1 + 0.012 * Math.sin(2 * Math.PI * 5.5 * t);
      ph += (2 * Math.PI * 392 * vib) / SR;
      ph2 += (2 * Math.PI * 392 * 1.26 * vib) / SR;
      const saw = (p) => 2 * (((p / (2 * Math.PI)) % 1 + 1) % 1) - 1;
      const env = Math.min(1, t / 0.03) * (t < 0.5 ? 1 : Math.max(0, (0.68 - t) / 0.18));
      v = (0.5 * saw(ph) + 0.34 * saw(ph2) + 0.16 * saw(ph * 2)) * env * 0.44;
    } else if (kind === 'boom') {
      const f = 45 + 160 * Math.exp(-t * 14);
      ph += (2 * Math.PI * f) / SR;
      const body = Math.sin(ph) * Math.exp(-t * 4.2);
      const noise = (Math.random() * 2 - 1) * Math.exp(-t * 26) * 0.4;
      v = (body * 0.95 + noise) * 0.9;
    } else if (kind === 'zap') {
      const f = 300 + 2600 * Math.exp(-t * 18);
      ph += (2 * Math.PI * f) / SR;
      v = (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.18 * Math.sin(3 * ph)) * Math.exp(-t * 8) * 0.5;
    } else if (kind === 'riser') {
      const f = 140 * Math.pow(2, t * 3.2);
      ph += (2 * Math.PI * f) / SR;
      const env = Math.pow(Math.min(1, t / 1.6), 1.6);
      v = (Math.sin(ph) * 0.5 + (Math.random() * 2 - 1) * 0.16) * env * 0.7;
    } else if (kind === 'chime') {
      const partials = [
        [880, 2.2, 0.5],
        [1320, 3.1, 0.3],
        [1760, 4.2, 0.2],
        [2640, 6.0, 0.12],
        [3520, 8.0, 0.08]
      ];
      for (const [f, dec, amp] of partials) v += amp * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * dec);
      v *= 0.5;
    } else if (kind === 'blip') {
      const f = 520 + 1100 * Math.exp(-t * 14);
      ph += (2 * Math.PI * f) / SR;
      v = Math.sin(ph) * Math.exp(-t * 20) * 0.6;
    } else if (kind === 'laser') {
      const f = 2200 * Math.exp(-t * 6) + 200;
      ph += (2 * Math.PI * f) / SR;
      v = (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * Math.exp(-t * 5) * 0.5;
    } else if (kind === 'pop') {
      const f = 700 * Math.exp(-t * 18) + 120;
      ph += (2 * Math.PI * f) / SR;
      v = Math.sin(ph) * Math.exp(-t * 22) * 0.75;
    }
    const fade = Math.min(1, t / 0.004, (dur - t) / 0.015);
    out[i] = v * clamp(fade, 0, 1);
  }
  return wavFromMono(out);
}

const SEEDS = [
  { id: 'seed_horn', name: 'Airhorn', icon: '📣', color: '#ff9f1c', hotkey: '1', kind: 'horn', dur: 0.8 },
  { id: 'seed_boom', name: 'Boom', icon: '💥', color: '#ff4d6d', hotkey: '2', kind: 'boom', dur: 0.9 },
  { id: 'seed_zap', name: 'Zap', icon: '⚡', color: '#4cc9f0', hotkey: '3', kind: 'zap', dur: 0.35 },
  { id: 'seed_riser', name: 'Riser', icon: '🚀', color: '#7b61ff', hotkey: '4', kind: 'riser', dur: 1.6 },
  { id: 'seed_chime', name: 'Chime', icon: '🔔', color: '#ffd60a', hotkey: '5', kind: 'chime', dur: 1.4 },
  { id: 'seed_blip', name: 'Blip', icon: '🎯', color: '#2ec4b6', hotkey: '6', kind: 'blip', dur: 0.14 },
  { id: 'seed_laser', name: 'Laser', icon: '🔫', color: '#39ff88', hotkey: '7', kind: 'laser', dur: 0.5 },
  { id: 'seed_pop', name: 'Pop', icon: '🫧', color: '#f72585', hotkey: '8', kind: 'pop', dur: 0.25 }
];

function seedSounds() {
  if (state) return;
  state = defaultState();
  SEEDS.forEach((seed, i) => {
    const file = `${seed.id}.wav`;
    try {
      fs.writeFileSync(path.join(SOUND_DIR, file), synth(seed.kind, seed.dur));
    } catch (err) {
      console.error('Seed write failed:', err.message);
    }
    state.sounds.push(
      normalizeSound(
        {
          id: seed.id,
          name: seed.name,
          file,
          mime: 'audio/wav',
          category: 'SFX',
          color: seed.color,
          icon: seed.icon,
          hotkey: seed.hotkey,
          order: i,
          createdAt: Date.now()
        },
        i
      )
    );
  });
  persistNow();
}

function migrateLegacySounds() {
  try {
    if (!fs.existsSync(LEGACY_SOUND_DIR)) return;
    let copied = 0;
    for (const name of fs.readdirSync(LEGACY_SOUND_DIR)) {
      const src = path.join(LEGACY_SOUND_DIR, name);
      const dst = path.join(SOUND_DIR, name);
      try {
        if (!fs.statSync(src).isFile() || fs.existsSync(dst)) continue;
        fs.copyFileSync(src, dst);
        copied += 1;
      } catch { /* ignore single file */ }
    }
    if (copied) console.log(`~ moved ${copied} sound${copied === 1 ? '' : 's'} into Sounds/`);
  } catch (err) {
    console.warn('Legacy sound migration skipped:', err.message);
  }
}

/* ------------------------------ SSE plumbing ------------------------------ */

function sendEvent(client, event, data) {
  try {
    client.res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch {
    /* ignore dead sockets */
  }
}

function broadcast(event, data, filter) {
  for (const client of clients) {
    if (filter && !filter(client)) continue;
    sendEvent(client, event, data);
  }
}

function activeOutput() {
  let out = null;
  for (const c of clients) if (c.role === 'output') out = c;
  return out;
}

function presencePayload() {
  const out = activeOutput();
  return { outputs: out ? 1 : 0, ready: out ? !!out.ready : false };
}

function broadcastPresence() {
  broadcast('presence', presencePayload());
}

function broadcastState() {
  broadcast('state', publicState());
}

function publicState() {
  return {
    sounds: state.sounds,
    categories: state.categories,
    settings: state.settings,
    ui,
    version: 4
  };
}

/* ------------------------------- sound utils ------------------------------- */

const MIME_EXT = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'audio/x-flac': '.flac',
  'audio/opus': '.opus'
};

const EXT_MIME = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.opus': 'audio/ogg'
};

function extFor(mime, original) {
  if (MIME_EXT[mime]) return MIME_EXT[mime];
  const ext = path.extname(String(original || '')).toLowerCase();
  if (EXT_MIME[ext]) return ext;
  return '.bin';
}

function audioMime(file) {
  return EXT_MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
}

function nextHotkey() {
  const used = new Set(state.sounds.map((s) => (s.hotkey || '').toLowerCase()).filter(Boolean));
  for (const key of HOTKEY_POOL) if (!used.has(key)) return key;
  return '';
}

function nextOrder() {
  return state.sounds.reduce((max, s) => Math.max(max, s.order || 0), -1) + 1;
}

function cleanSoundPatch(patch) {
  const out = {};
  if (!patch || typeof patch !== 'object') return out;
  if ('name' in patch) {
    const v = String(patch.name || '').trim().slice(0, 60);
    if (v) out.name = v;
  }
  if ('category' in patch) out.category = String(patch.category || '').trim().slice(0, 40);
  if ('icon' in patch) out.icon = String(patch.icon || '🔊').slice(0, 8) || '🔊';
  if ('color' in patch) {
    const v = String(patch.color || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) out.color = v.toLowerCase();
  }
  if ('volume' in patch && Number.isFinite(+patch.volume)) out.volume = clamp(+patch.volume, 0, 2);
  if ('speed' in patch && Number.isFinite(+patch.speed)) out.speed = clamp(+patch.speed, 0.5, 2);
  if ('loop' in patch) out.loop = !!patch.loop;
  if ('hotkey' in patch) out.hotkey = String(patch.hotkey || '').trim().slice(0, 12);
  return out;
}

/* --------------------------------- HTTP API -------------------------------- */

async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method || 'GET';

  if (p === '/api/events' && method === 'GET') return handleEvents(req, res, url);
  if (p === '/api/state' && method === 'GET') return json(res, 200, publicState());
  if (p === '/api/info' && method === 'GET') {
    return json(res, 200, { port: PORT, urls: lanUrls(), hostname: os.hostname(), live: !!state.settings.live });
  }

  if (p === '/api/ui' && method === 'GET') {
    return json(res, 200, { ui, defaults: defaultUi() });
  }

  if (p === '/api/ui' && (method === 'POST' || method === 'PUT')) {
    const body = await readJson(req, 2 * 1024 * 1024);
    const incoming = body && typeof body === 'object' && body.ui && typeof body.ui === 'object' ? body.ui : body;
    ui = normalizeUi(incoming);
    writeUi(ui);
    broadcast('ui', ui);
    console.log('~ config/ui.json updated');
    return json(res, 200, { ok: true, ui });
  }

  if (p === '/api/ui/reset' && method === 'POST') {
    ui = defaultUi();
    writeUi(ui);
    broadcast('ui', ui);
    return json(res, 200, { ok: true, ui });
  }

  if (p === '/api/live' && method === 'POST') {
    if (!isLoopback(req)) return json(res, 403, { error: 'local-only' });
    const body = await readJson(req);
    state.settings.live = !!body.live;
    persistSoon();
    const payload = { live: state.settings.live, urls: lanUrls(), port: PORT };
    broadcast('live', payload);
    broadcastState();
    console.log(`~ go live ${state.settings.live ? 'ON' : 'OFF'}`);
    return json(res, 200, { ok: true, live: state.settings.live, urls: lanUrls() });
  }

  if (p === '/api/command' && method === 'POST') {
    const body = await readJson(req);
    const cmd = normalizeCommand(body);
    if (!cmd) return json(res, 400, { error: 'bad-command' });
    const out = activeOutput();
    if (!out) return json(res, 409, { error: 'no-output' });
    sendEvent(out, 'cmd', cmd);
    return json(res, 200, { ok: true, ready: !!out.ready });
  }

  if (p === '/api/activity' && method === 'POST') {
    const body = await readJson(req);
    const playing = Array.isArray(body.playing) ? body.playing.filter((x) => typeof x === 'string').slice(0, 200) : [];
    activity = { playing, at: Date.now() };
    broadcast('activity', activity);
    return json(res, 200, { ok: true });
  }

  if (p === '/api/status' && method === 'POST') {
    const body = await readJson(req);
    const client = [...clients].find((c) => c.id === body.clientId);
    if (client && client.role === 'output') {
      client.ready = !!body.ready;
      broadcastPresence();
    }
    return json(res, 200, { ok: true });
  }

  if (p === '/api/settings' && method === 'POST') {
    const body = await readJson(req);
    if ('masterVolume' in body && Number.isFinite(+body.masterVolume)) {
      state.settings.masterVolume = clamp(+body.masterVolume, 0, 1.5);
    }
    if (Array.isArray(body.routes)) state.settings.routes = sanitizeRoutes(body.routes);
    persistSoon();
    broadcastState();
    return json(res, 200, { ok: true });
  }

  if (p === '/api/sounds' && method === 'POST') return handleUpload(req, res, url);

  if (p.startsWith('/api/sounds/')) {
    const id = decodeURIComponent(p.slice('/api/sounds/'.length));
    const sound = state.sounds.find((s) => s.id === id);
    if (!sound) return json(res, 404, { error: 'not-found' });

    if (method === 'PATCH') {
      const patch = cleanSoundPatch(await readJson(req));
      if (patch.hotkey) {
        for (const s of state.sounds) {
          if (s.id !== id && (s.hotkey || '').toLowerCase() === patch.hotkey.toLowerCase()) s.hotkey = '';
        }
      }
      Object.assign(sound, patch);
      persistSoon();
      broadcastState();
      return json(res, 200, sound);
    }

    if (method === 'DELETE') {
      state.sounds = state.sounds.filter((s) => s.id !== id);
      state.sounds.forEach((s, i) => { s.order = i; });
      try { fs.unlinkSync(path.join(SOUND_DIR, sound.file)); } catch { /* ignore */ }
      activity.playing = activity.playing.filter((x) => x !== id);
      persistNow();
      broadcastState();
      broadcast('activity', activity);
      return json(res, 200, { ok: true });
    }
  }

  if (p.startsWith('/api/audio/')) {
    return serveAudio(req, res, decodeURIComponent(p.slice('/api/audio/'.length)));
  }

  if (p === '/api/reorder' && method === 'POST') {
    const body = await readJson(req);
    const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === 'string') : [];
    const rank = new Map(ids.map((id, i) => [id, i]));
    state.sounds.sort((a, b) => (rank.has(a.id) ? rank.get(a.id) : 1e6) - (rank.has(b.id) ? rank.get(b.id) : 1e6));
    state.sounds.forEach((s, i) => { s.order = i; });
    persistSoon();
    broadcastState();
    return json(res, 200, { ok: true });
  }

  if (p === '/api/categories' && method === 'POST') {
    const body = await readJson(req);
    const name = String(body.name || '').trim().slice(0, 40);
    if (!name) return json(res, 400, { error: 'empty-name' });
    if (!state.categories.some((c) => c.toLowerCase() === name.toLowerCase())) {
      state.categories.push(name);
      persistSoon();
      broadcastState();
    }
    return json(res, 200, { ok: true, categories: state.categories });
  }

  if (p.startsWith('/api/categories/') && method === 'DELETE') {
    const name = decodeURIComponent(p.slice('/api/categories/'.length));
    state.categories = state.categories.filter((c) => c !== name);
    for (const s of state.sounds) if (s.category === name) s.category = '';
    persistSoon();
    broadcastState();
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'not-found' });
}

function normalizeCommand(body) {
  if (!body || typeof body !== 'object') return null;
  const type = String(body.type || '');
  if (type === 'stopAll') return { type };
  if (type !== 'play' && type !== 'stop') return null;
  const id = String(body.id || '');
  if (!state.sounds.some((s) => s.id === id)) return null;
  return { type, id };
}

async function handleUpload(req, res, url) {
  const name = String(url.searchParams.get('name') || '').trim().slice(0, 60);
  const category = String(url.searchParams.get('category') || '').trim().slice(0, 40);
  const mime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  const buf = await readBody(req, MAX_UPLOAD);
  if (!buf.length) return json(res, 400, { error: 'empty-upload' });

  const id = 'snd_' + crypto.randomBytes(4).toString('hex');
  const file = id + extFor(mime, url.searchParams.get('ext'));
  await fs.promises.writeFile(path.join(SOUND_DIR, file), buf);

  const sound = normalizeSound(
    {
      id,
      name: name || 'Untitled',
      file,
      mime: mime || audioMime(file),
      category,
      color: COLORS[state.sounds.length % COLORS.length],
      icon: '🔊',
      hotkey: nextHotkey(),
      order: nextOrder(),
      createdAt: Date.now()
    },
    state.sounds.length
  );

  state.sounds.push(sound);
  persistNow();
  broadcastState();
  console.log(`+ sound "${sound.name}" (${(buf.length / 1024).toFixed(0)} KB)`);
  return json(res, 201, sound);
}

function serveAudio(req, res, id) {
  const sound = state.sounds.find((s) => s.id === id);
  if (!sound) return json(res, 404, { error: 'not-found' });
  const file = path.join(SOUND_DIR, sound.file);
  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return json(res, 404, { error: 'missing-file' });
  }
  const type = audioMime(sound.file);
  const range = req.headers.range;

  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m) return json(res, 416, { error: 'bad-range' });
    let start;
    let end;
    if (!m[1] && m[2]) {
      start = Math.max(0, stat.size - parseInt(m[2], 10));
      end = stat.size - 1;
    } else {
      start = m[1] ? parseInt(m[1], 10) : 0;
      end = m[2] ? parseInt(m[2], 10) : stat.size - 1;
    }
    start = clamp(start, 0, Math.max(0, stat.size - 1));
    end = clamp(end, start, Math.max(0, stat.size - 1));
    res.writeHead(206, {
      'Content-Type': type,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-cache'
    });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }

  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache'
  });
  return fs.createReadStream(file).pipe(res);
}

function handleEvents(req, res, url) {
  const role = url.searchParams.get('role') === 'output' ? 'output' : 'remote';
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write(': connected\n\n');

  const client = {
    id: crypto.randomBytes(6).toString('hex'),
    role,
    res,
    ready: false
  };
  clients.add(client);

  sendEvent(client, 'hello', {
    clientId: client.id,
    role,
    state: publicState(),
    presence: presencePayload(),
    activity
  });
  broadcastPresence();

  const ping = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { /* ignore */ }
  }, 15000);

  req.on('close', () => {
    clearInterval(ping);
    clients.delete(client);
    if (role === 'output') {
      activity = { playing: [], at: Date.now() };
      broadcast('activity', activity);
    }
    broadcastPresence();
  });
  req.on('error', () => { /* ignore */ });
}

/* --------------------------------- static --------------------------------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8'
};

function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  if (/^\/remote\/?$/i.test(rel)) rel = '/index.html';
  let decoded;
  try {
    decoded = decodeURIComponent(rel);
  } catch {
    return json(res, 400, { error: 'bad-path' });
  }

  if (IS_SEA) {
    const key = decoded.replace(/^\/+/, '');
    let data;
    try {
      data = Buffer.from(sea.getAsset(key));
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(key).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-cache'
    });
    return res.end(data);
  }

  const full = path.normalize(path.join(PUBLIC_DIR, decoded));
  if (!full.startsWith(PUBLIC_DIR)) return json(res, 403, { error: 'forbidden' });

  fs.readFile(full, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
      'Content-Length': data.length,
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

/* --------------------------------- network -------------------------------- */

function isLoopback(req) {
  const raw = (req.socket && req.socket.remoteAddress) || '';
  const ip = raw.replace(/^::ffff:/i, '');
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip === '';
}

function notLivePage() {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PieSo SB — not live</title>
<style>
  body { margin: 0; min-height: 100dvh; display: grid; place-items: center; background: #07080c; color: #eef1f8; font: 15px/1.5 -apple-system, "Segoe UI", Roboto, sans-serif; padding: 24px; }
  .card { max-width: 420px; text-align: center; }
  .logo { width: 56px; height: 56px; margin: 0 auto 16px; display: grid; place-items: center; border-radius: 16px; background: #ccff3f; color: #0a0c10; font-size: 26px; font-weight: 900; }
  h1 { font-size: 20px; margin: 0 0 10px; letter-spacing: .04em; }
  p { margin: 8px 0; color: #98a0b5; }
  code { color: #d8ff9a; background: rgba(255,255,255,.06); padding: 2px 6px; border-radius: 6px; }
</style></head>
<body><div class="card">
  <div class="logo">▲</div>
  <h1>PieSo SB isn't live</h1>
  <p>The soundboard deck is not accepting phone connections right now.</p>
  <p>On the PC, open <code>http://localhost:${PORT}</code> and press <b>Go Live</b>, then refresh this page.</p>
</div></body></html>`;
}

function isPrivate(ip) {
  return (
    ip.startsWith('192.168.') ||
    ip.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

function lanUrls() {
  const found = [];
  const nets = os.networkInterfaces();
  for (const [name, addrs] of Object.entries(nets)) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      found.push({
        iface: name,
        ip: a.address,
        url: `http://${a.address}:${PORT}`,
        private: isPrivate(a.address),
        virtual: /virtual|vmware|vbox|hyper-v|vethernet|tap|tun|loopback|tailscale|zerotier/i.test(name)
      });
    }
  }
  found.sort((a, b) => Number(b.private) - Number(a.private) || Number(a.virtual) - Number(b.virtual));
  return found;
}

/* --------------------------------- server --------------------------------- */

const server = http.createServer(async (req, res) => {
  const at = Date.now();
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    return json(res, 400, { error: 'bad-url' });
  }

  try {
    if (!state.settings.live && !isLoopback(req)) {
      if (url.pathname.startsWith('/api/')) return json(res, 403, { error: 'not-live' });
      res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(notLivePage());
    }

    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else if (req.method === 'GET' || req.method === 'HEAD') {
      serveStatic(req, res, url.pathname);
    } else {
      json(res, 405, { error: 'method-not-allowed' });
    }
  } catch (err) {
    const code = err.status || 500;
    if (code >= 500) console.error(`${req.method} ${url.pathname} →`, err);
    if (!res.headersSent) json(res, code, { error: err.message || 'server-error' });
    else res.end();
  }

  if (url.pathname.startsWith('/api/') && url.pathname !== '/api/events') {
    const ms = Date.now() - at;
    if (ms > 1500) console.log(`${req.method} ${url.pathname} (${ms}ms)`);
  }
});

migrateLegacySounds();
seedSounds();

/* Hand-editing config/ui.json applies live, without restarting. */
let uiWatchTimer = null;
try {
  fs.watch(CONFIG_DIR, (event, filename) => {
    if (!filename || path.basename(String(filename)) !== 'ui.json') return;
    clearTimeout(uiWatchTimer);
    uiWatchTimer = setTimeout(() => {
      try {
        const raw = fs.readFileSync(UI_FILE, 'utf8');
        const nextUi = normalizeUi(JSON.parse(raw));
        if (JSON.stringify(nextUi) === JSON.stringify(ui)) return;
        ui = nextUi;
        broadcast('ui', ui);
        console.log('~ config/ui.json reloaded');
      } catch (err) {
        console.error('config/ui.json is invalid — keeping the previous UI:', err.message);
      }
    }, 260);
  });
} catch (err) {
  console.warn('Could not watch config/ui.json:', err.message);
}

server.listen(PORT, HOST, () => {
  const urls = lanUrls();
  const live = !!state.settings.live;
  const lines = [
    '',
    '  ╔══════════════════════════════════════════════╗',
    '  ║              P I E S O   S B                 ║',
    '  ╚══════════════════════════════════════════════╝',
    '',
    `  PC deck    http://localhost:${PORT}`,
    ...urls.map((u, i) => `  iPhone ${i === 0 ? '   ' : '    '}  ${u.url}/remote`),
    '',
    `  Go Live    ${live ? 'ON — phones can connect' : 'OFF — press Go Live on the deck'}`,
    `  Folder     ${ROOT}`,
    `  Sounds     ${SOUND_DIR}`,
    `  Config     ${UI_FILE}`,
    '',
    '  Keep this window open. Press Ctrl+C to stop.',
    ''
  ];
  console.log(lines.join('\n'));

  if (IS_SEA && process.env.PIESO_NO_OPEN !== '1') {
    try {
      const { spawn } = require('child_process');
      spawn('cmd', ['/c', 'start', '', `http://localhost:${PORT}`], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      }).unref();
    } catch { /* opening the browser is best-effort */ }
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const hint = IS_SEA
      ? 'set PORT=4322 && "PieSo SB.exe"'
      : 'set PORT=4322 && node server.js';
    console.error(`\nPort ${PORT} is already in use. Close the other copy or set another port:  ${hint}\n`);
  } else {
    console.error(err);
  }
  process.exit(1);
});
