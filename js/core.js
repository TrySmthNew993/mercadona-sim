/* ═══════════════════════════════════════════════════════════════
   CAJERO! — core: utils, data, save, sound, shared UI helpers
   ═══════════════════════════════════════════════════════════════ */
'use strict';

const W = 1280, H = 720;
const SAVE_KEY = 'cajero_mercadona_save_v2';
const SHIFT_SECONDS = 120;

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const fmt = (n) => '€' + (Math.round(n * 100) / 100).toFixed(2);
const fmt0 = (n) => '€' + Math.round(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const signed = (n) => (n >= 0 ? '+' : '−') + fmt(Math.abs(n)).slice(1);

/* ═════════════ DATA ═════════════ */
const PRODUCTS = [
  { e: '🥛', n: 'Leche Hacendado', p: 1.10, c: '#e9f1fb' },
  { e: '🧀', n: 'Queso curado', p: 3.45, c: '#fff1c2' },
  { e: '🍞', n: 'Pan de molde', p: 1.35, c: '#f8dfb6' },
  { e: '🍎', n: 'Manzanas', p: 2.20, c: '#ffe0dc' },
  { e: '🍌', n: 'Plátanos', p: 1.75, c: '#fff4b8' },
  { e: '🥩', n: 'Carne picada', p: 4.90, c: '#ffd8d4' },
  { e: '🐟', n: 'Salmón fresco', p: 6.20, c: '#ffe2d1' },
  { e: '🥤', n: 'Cola 2L', p: 1.65, c: '#e2e5ea' },
  { e: '🍫', n: 'Chocolate', p: 2.05, c: '#f0d8c4' },
  { e: '🍪', n: 'Galletas María', p: 1.89, c: '#f6e6c6' },
  { e: '🧴', n: 'Gel de ducha', p: 3.10, c: '#dbf1e9' },
  { e: '🧻', n: 'Papel 12 rollos', p: 4.75, c: '#f1f1f1' },
  { e: '🥚', n: 'Huevos M', p: 2.45, c: '#fff6d6' },
  { e: '🍅', n: 'Tomates', p: 1.99, c: '#ffdcdc' },
  { e: '☕', n: 'Café molido', p: 3.80, c: '#e8d4c2' },
  { e: '🧼', n: 'Jabón de manos', p: 1.55, c: '#d8eff7' },
  { e: '🥦', n: 'Brócoli', p: 1.69, c: '#def3d8' },
  { e: '🍗', n: 'Pollo entero', p: 5.60, c: '#ffe0c7' },
  { e: '🥖', n: 'Baguette', p: 0.95, c: '#f8e1b7' },
  { e: '🍊', n: 'Naranjas', p: 2.30, c: '#ffe5c1' },
  { e: '🫒', n: 'Aceitunas', p: 1.45, c: '#e8edcc' },
  { e: '🍷', n: 'Vino tinto', p: 4.30, c: '#eddede' },
  { e: '🧃', n: 'Zumo natural', p: 2.15, c: '#ffedc9' },
  { e: '🍨', n: 'Helado', p: 3.25, c: '#f4e2f0' },
];

const RANKS = [
  { name: 'Trainee',         xp: 0,    salary: 38,  icon: '🪪', perk: 'Learning the scanner. You got this.' },
  { name: 'Cashier',         xp: 120,  salary: 46,  icon: '🧑‍💼', perk: 'Officially on the schedule.' },
  { name: 'Senior Cashier',  xp: 320,  salary: 56,  icon: '⭐', perk: 'FOCUS ability unlocked (Space).' },
  { name: 'Shift Lead',      xp: 650,  salary: 70,  icon: '🔑', perk: 'The career fork appears.' },
  { name: 'Assistant Manager', xp: 1050, salary: 88, icon: '📋', perk: 'Tomás, your new hire, helps you scan.' },
  { name: 'Store Manager',   xp: 1550, salary: 112, icon: '🏪', perk: '+10% tips as a respected boss.' },
  { name: 'Regional Director', xp: 2200, salary: 150, icon: '🏙️', perk: 'The board is watching. CEO offer ahead.' },
  { name: 'Retail Legend',   xp: 3000, salary: 200, icon: '👑', perk: 'You are the store.' },
];

const UPGRADES = [
  { id: 'scanner', icon: '📡', name: 'Laser Scanner Mk II', desc: 'Scan cooldown −12% per level.', max: 3, costs: [80, 160, 280] },
  { id: 'belt',    icon: '⏳', name: 'Belt Governor',        desc: 'Belt runs 8% slower per level.', max: 2, costs: [110, 240] },
  { id: 'mat',     icon: '🦶', name: 'Ergonomic Mat',        desc: 'Customers lose patience 12% slower.', max: 3, costs: [70, 140, 250] },
  { id: 'aura',    icon: '😊', name: 'Friendly Aura',        desc: 'Queue patience drains 15% slower.', max: 2, costs: [90, 190] },
  { id: 'card',    icon: '💳', name: 'Pro Card Reader',      desc: 'Bigger green window on card taps.', max: 2, costs: [100, 210] },
  { id: 'drawer',  icon: '🧾', name: 'Smart Cash Drawer',    desc: 'Highlights the exact change. Once per shift, auto-gives it.', max: 1, costs: [130] },
  { id: 'charm',   icon: '💅', name: 'Charm School',         desc: '+20% tips per level.', max: 3, costs: [85, 180, 300] },
  { id: 'snack',   icon: '🍬', name: 'Drawer Snacks',        desc: 'Start each shift with focus partly charged.', max: 2, costs: [60, 150] },
];

const ACHIEVEMENTS = [
  { id: 'first',    icon: '🕘', name: 'First Day',        desc: 'Finish your first shift.' },
  { id: 'combo25',  icon: '🔥', name: 'Speed Demon',      desc: 'Reach a ×25 perfect-scan combo.' },
  { id: 'change10', icon: '🪙', name: 'Human Calculator', desc: 'Give exact cash change 10 times.' },
  { id: 'star3',    icon: '🌟', name: 'Employee of the Month', desc: 'Earn 3 stars in a shift.' },
  { id: 'mystery',  icon: '🕵️', name: 'Mystery Approved', desc: 'Pass a mystery shopper visit.' },
  { id: 'manager',  icon: '🏪', name: 'Middle Management', desc: 'Reach Store Manager.' },
  { id: 'ownshop',  icon: '🏬', name: 'Emprende!',        desc: 'Open Mi Mercado.' },
  { id: 'empire',   icon: '🏙️', name: 'Retail Empire',    desc: 'Run three stores.' },
  { id: 'ceo',      icon: '👑', name: 'CEO Material',     desc: 'Reach the Mercadona ending.' },
  { id: 'founder',  icon: '💼', name: 'Founder',          desc: 'Reach the Mi Mercado ending.' },
];

const BIZ_GOAL = { stores: 3, rep: 75, cash: 3500 };

const CUSTOMER_NAMES = ['Lucía', 'Paco', 'Mari Carmen', 'Jorge', 'Aitana', 'Manolo', 'Rocío', 'Sergio', 'Paula', 'Iker', 'Dolores', 'Adrián', 'Nuria', 'Vicente', 'Alba', 'Rubén', 'Lola', 'Andrés', 'Amparo', 'Diego', 'Marta', 'Fernando', 'Celia', 'Óscar'];
const SKIN_TONES = ['#f4cba8', '#eab68d', '#d79a6c', '#b9784b', '#8d5b34', '#6b4326'];
const HAIR_COLORS = ['#2b2118', '#4a3424', '#6a4a2c', '#9a6a3a', '#c9a06a', '#1a1a1a', '#7a7a7a', '#b3502e'];
const SHIRT_COLORS = ['#d45d5d', '#4b7fb5', '#6aab6a', '#d3a244', '#8a6bb3', '#468c85', '#d07a9a', '#567a9a', '#c96b3c', '#5d6975'];

/* ═════════════ SAVE ═════════════ */
function defaultSave() {
  return {
    started: false,
    day: 1,
    money: 0,
    xp: 0,
    upgrades: {},
    stats: { shifts: 0, served: 0, perfects: 0, misses: 0, cashPerfect: 0, bestCombo: 0, revenue: 0, star3: 0, mystery: 0 },
    branch: null,
    alignment: 0,
    flags: { seniorStory: false, branchStory: false, branchOfferDay: 0, ceoStory: false, ending: null },
    business: null,
    achievements: [],
    sound: true,
  };
}

let save = defaultSave();

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    const base = defaultSave();
    save = {
      ...base,
      ...data,
      stats: { ...base.stats, ...(data.stats || {}) },
      flags: { ...base.flags, ...(data.flags || {}) },
      upgrades: { ...(data.upgrades || {}) },
      achievements: Array.isArray(data.achievements) ? data.achievements : [],
    };
  } catch (e) { console.warn('Save load failed', e); save = defaultSave(); }
}

function persist() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
}

function rankIndex(xp = save.xp) {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i].xp) idx = i;
  return idx;
}
function rankInfo() { return RANKS[rankIndex()]; }
function nextRank() { return RANKS[Math.min(RANKS.length - 1, rankIndex() + 1)]; }
function upLvl(id) { return save.upgrades[id] || 0; }
function upTotal() { return Object.values(save.upgrades).reduce((a, b) => a + b, 0); }

function addXP(n) {
  const before = rankIndex();
  save.xp = Math.max(0, save.xp + Math.round(n));
  const after = rankIndex();
  persist();
  return after > before ? RANKS[after] : null;
}

function moneyDelta(n) {
  save.money = Math.max(0, Math.round((save.money + n) * 100) / 100);
  persist();
}

function unlock(id) {
  if (save.achievements.includes(id)) return false;
  save.achievements.push(id);
  persist();
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (a) {
    toast(`${a.icon} Badge unlocked — <b>${a.name}</b>`, 'gold');
    Sound.levelup();
  }
  return true;
}

function resetGame() {
  save = defaultSave();
  save.started = true;
  persist();
  G.returnToBusiness = false;
  G.pendingStory = null;
  goBriefing();
}

/* ═════════════ SOUND ═════════════ */
const Sound = {
  ctx: null,
  enabled: true,
  init() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { /* audio is a bonus */ }
  },
  tone(freq, dur = 0.08, type = 'sine', vol = 0.055, when = 0, slide = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  },
  scan() { this.tone(1180, 0.055, 'square', 0.035); },
  perfect() { this.tone(880, 0.06, 'triangle', 0.05); this.tone(1320, 0.1, 'triangle', 0.045, 0.055); },
  busy() { this.tone(180, 0.05, 'square', 0.025); },
  error() { this.tone(180, 0.18, 'sawtooth', 0.05, 0, 70); },
  coin() { this.tone(1046, 0.07, 'sine', 0.05); this.tone(1568, 0.12, 'sine', 0.04, 0.06); },
  cash() { this.tone(740, 0.06, 'square', 0.04); this.tone(990, 0.08, 'square', 0.04, 0.07); this.tone(1480, 0.16, 'sine', 0.05, 0.14); },
  card() { this.tone(1568, 0.08, 'sine', 0.05); this.tone(2093, 0.12, 'sine', 0.04, 0.1); },
  ui() { this.tone(620, 0.04, 'sine', 0.025); },
  levelup() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.05, i * 0.09)); },
  bad() { this.tone(220, 0.25, 'sawtooth', 0.045, 0, 110); },
  tick() { this.tone(880, 0.05, 'square', 0.03); },
  go() { this.tone(660, 0.1, 'triangle', 0.05); this.tone(1320, 0.25, 'triangle', 0.05, 0.1); },
  alarm() { this.tone(660, 0.12, 'square', 0.04); this.tone(520, 0.14, 'square', 0.04, 0.14); },
};

/* ═════════════ SHARED UI ═════════════ */
const G = {
  screen: 'menu',
  t: 0,
  shift: null,
  paused: false,
  payment: null,
  pendingStory: null,
  lastResult: null,
  returnToBusiness: false,
  freight: false,
  mouse: { x: -999, y: -999 },
  idle: 0,
  lastShopName: '',
  fx: [],
  shake: 0,
  flash: null,
  hoverItem: null,
};

function toast(msg, type = '') {
  const wrap = $('#toasts');
  if (!wrap) return;
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.innerHTML = msg;
  wrap.appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 320); }, 3400);
}

function openModal(html, onMount) {
  const modal = $('#modal');
  $('#modal-box').innerHTML = html;
  modal.classList.remove('hidden');
  if (onMount) onMount($('#modal-box'));
}
function closeModal() { $('#modal').classList.add('hidden'); }

function showScreen(name) {
  G.screen = name;
  $$('.screen').forEach((s) => s.classList.add('hidden'));
  const el = $('#screen-' + name);
  if (el) el.classList.remove('hidden');
  const hud = $('#hud');
  if (name === 'play') hud.classList.remove('hidden'); else hud.classList.add('hidden');
  if (name !== 'play') { $('#payment').classList.add('hidden'); }
}

function hideAllScreens() { $$('.screen').forEach((s) => s.classList.add('hidden')); G.screen = 'play'; }

function setSoundEnabled(on) {
  save.sound = on;
  Sound.enabled = on;
  persist();
  const btn = $('#btn-sound');
  if (btn) btn.textContent = on ? '🔊' : '🔇';
}

function daysWord(n) { return n === 1 ? 'day' : 'days'; }

/* Small shared key handler for modals */
document.addEventListener('pointerdown', () => Sound.init(), { once: true });
