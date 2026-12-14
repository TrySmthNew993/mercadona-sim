/* ═══════════════════════════════════════════════════════════════
   SCENES — canvas setup, scenery, characters, effects, render loop
   ═══════════════════════════════════════════════════════════════ */
'use strict';

const canvas = $('#game');
const ctx = canvas.getContext('2d');

const BELT = { x0: 138, x1: 884, y: 510, sweet0: 718, sweet1: 858 };
const COUNTER_TOP = 474;
const SCANNER_X = 962;
const BAG_X = 1094;
const PLAYER_X = 1218;

let dpr = 1;
function resizeCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.round(W * scale) + 'px';
  canvas.style.height = Math.round(H * scale) + 'px';
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);

function canvasPoint(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - r.left) / r.width) * W,
    y: ((ev.clientY - r.top) / r.height) * H,
  };
}

/* ═════════════ SCENERY BUILDERS ═════════════ */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function shopTitle() {
  return (save.branch === 'own' && save.business) ? 'MI MERCADO' : 'MERCADONA';
}

function buildShelf(c, x, y, w, h, seed) {
  const rand = mulberry32(seed);
  // frame
  c.fillStyle = '#c9c0ad';
  roundRect(c, x, y, w, h, 8); c.fill();
  c.fillStyle = '#f3edde';
  roundRect(c, x + 8, y + 10, w - 16, h - 22, 4); c.fill();

  const rows = 3;
  const rowH = (h - 26) / rows;
  for (let r = 0; r < rows; r++) {
    const ry = y + 14 + r * rowH;
    // shelf board
    c.fillStyle = '#d8d0bd';
    c.fillRect(x + 8, ry + rowH - 8, w - 16, 6);
    // products
    const n = Math.floor((w - 34) / 34);
    for (let i = 0; i < n; i++) {
      if (rand() < 0.12) continue;
      const px = x + 18 + i * 34;
      const prod = PRODUCTS[Math.floor(rand() * PRODUCTS.length)];
      const pw = 22 + rand() * 4;
      const ph = 20 + rand() * 10;
      c.fillStyle = prod.c;
      roundRect(c, px, ry + rowH - 14 - ph, pw, ph, 3); c.fill();
      c.fillStyle = 'rgba(0,0,0,.07)';
      c.fillRect(px + 2, ry + rowH - 18, pw - 4, 4);
      c.font = '10px serif';
      c.textAlign = 'center';
      c.fillText(prod.e, px + pw / 2, ry + rowH - 20);
      if (rand() < 0.25) {
        c.fillStyle = '#f2b134';
        c.fillRect(px + 3, ry + rowH - 9, 14, 5);
      }
    }
  }
  // header strip
  c.fillStyle = '#007a3d';
  roundRect(c, x + 14, y - 9, 112, 18, 5); c.fill();
  c.fillStyle = '#fffdf2';
  c.font = '800 10px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.fillText(rand() < .5 ? 'HACENDADO' : 'FRESCOS', x + 70, y + 4);
  c.textAlign = 'left';
}

function buildBackdrop() {
  const bg = document.createElement('canvas');
  bg.width = W; bg.height = H;
  const c = bg.getContext('2d');
  const name = shopTitle();
  G.lastShopName = name;

  // ── wall
  const wall = c.createLinearGradient(0, 0, 0, 500);
  wall.addColorStop(0, '#f4eddc');
  wall.addColorStop(1, '#ded4bf');
  c.fillStyle = wall;
  c.fillRect(0, 0, W, 520);

  // faint wall tiles
  c.strokeStyle = 'rgba(120, 105, 80, 0.06)';
  c.lineWidth = 1;
  for (let x = 0; x < W; x += 76) { c.beginPath(); c.moveTo(x, 64); c.lineTo(x, 470); c.stroke(); }
  for (let y = 96; y < 470; y += 58) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }

  // ── ceiling
  const ceil = c.createLinearGradient(0, 0, 0, 68);
  ceil.addColorStop(0, '#fff9e9');
  ceil.addColorStop(1, '#ece3ce');
  c.fillStyle = ceil;
  c.fillRect(0, 0, W, 66);
  c.fillStyle = 'rgba(90, 75, 50, 0.12)';
  c.fillRect(0, 64, W, 3);

  // hanging lights
  for (const lx of [250, 640, 1030]) {
    c.strokeStyle = '#8c8474'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, 30); c.stroke();
    c.fillStyle = '#3f4a43';
    roundRect(c, lx - 36, 28, 72, 9, 4); c.fill();
    const glow = c.createRadialGradient(lx, 44, 2, lx, 44, 150);
    glow.addColorStop(0, 'rgba(255, 236, 170, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 236, 170, 0.16)');
    glow.addColorStop(1, 'rgba(255, 236, 170, 0)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(lx, 44, 150, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f7edc8';
    roundRect(c, lx - 30, 34, 60, 8, 4); c.fill();
  }

  // ── brand sign
  const signW = 424, signX = W / 2 - signW / 2;
  c.save();
  c.shadowColor = 'rgba(0, 50, 25, 0.35)';
  c.shadowBlur = 18; c.shadowOffsetY = 6;
  const sign = c.createLinearGradient(0, 62, 0, 124);
  sign.addColorStop(0, '#0a8f48');
  sign.addColorStop(1, '#006a35');
  c.fillStyle = sign;
  roundRect(c, signX, 70, signW, 58, 10); c.fill();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.font = '900 37px "Trebuchet MS", "Segoe UI", sans-serif';
  c.textAlign = 'center';
  c.fillText(name, W / 2, 111);
  c.font = '700 9px "Trebuchet MS", sans-serif';
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.letterSpacing = '4px';
  c.fillText('SUPERMERCADOS DE CONFIANZA', W / 2, 124);
  c.textAlign = 'left';

  // ── side posters
  function poster(x, y, w, h, color, title, emoji, lines) {
    c.save();
    c.shadowColor = 'rgba(60, 50, 30, 0.18)'; c.shadowBlur = 12; c.shadowOffsetY = 4;
    c.fillStyle = '#fffdf4';
    roundRect(c, x, y, w, h, 8); c.fill();
    c.restore();
    c.fillStyle = color;
    roundRect(c, x + 6, y + 6, w - 12, h - 12, 5); c.fill();
    c.fillStyle = '#fffdf2';
    c.font = '900 17px "Trebuchet MS", sans-serif';
    c.textAlign = 'center';
    c.fillText(title, x + w / 2, y + 32);
    c.font = '44px serif';
    c.fillText(emoji, x + w / 2, y + h / 2 + 18);
    c.font = '800 10px "Trebuchet MS", sans-serif';
    lines.forEach((l, i) => c.fillText(l, x + w / 2, y + h - 44 + i * 15));
    c.textAlign = 'left';
  }
  poster(24, 140, 150, 224, '#dd3b34', 'OFERTAS', '🫒', ['ACEITE 1L', '€3.99']);
  poster(1106, 132, 150, 234, '#007a3d', 'FRESCOS', '🥦', ['DEL HUERTO', 'A TU MESA']);

  // ── shelves
  buildShelf(c, 206, 168, 362, 212, 11);
  buildShelf(c, 704, 168, 362, 212, 27);

  // center stand
  c.fillStyle = '#c9a26b';
  roundRect(c, 584, 208, 112, 156, 7); c.fill();
  c.fillStyle = '#ead9b4';
  roundRect(c, 592, 216, 96, 140, 4); c.fill();
  c.fillStyle = '#007a3d';
  c.font = '900 12px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.fillText('HACENDADO', 640, 236);
  for (let i = 0; i < 3; i++) {
    c.font = '25px serif';
    c.fillText(['🫒', '🍷', '🧀'][i], 640, 272 + i * 30);
  }
  c.fillStyle = '#e23b3b';
  c.font = '800 10px "Trebuchet MS", sans-serif';
  c.fillText('CALIDAD', 640, 348);

  // small price tags on shelf edges
  c.fillStyle = '#f2b134';
  c.fillRect(316, 274, 26, 12);
  c.fillRect(826, 274, 26, 12);
  c.fillRect(470, 342, 26, 12);

  // ── floor
  const floor = c.createLinearGradient(0, 380, 0, 720);
  floor.addColorStop(0, '#e9e2d2');
  floor.addColorStop(1, '#d7cfbb');
  c.fillStyle = floor;
  c.fillRect(0, 470, W, 250);
  c.strokeStyle = 'rgba(110, 95, 65, 0.13)';
  c.lineWidth = 1.5;
  for (let y = 474; y < 720; y += 58) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  for (let x = -60; x < W + 60; x += 92) {
    c.beginPath(); c.moveTo(x, 470); c.lineTo(x - 36, 720); c.stroke();
  }

  // plant by the entrance
  c.fillStyle = '#b7774a';
  roundRect(c, 1020, 392, 54, 62, 8); c.fill();
  for (let i = 0; i < 6; i++) {
    c.fillStyle = ['#3f8a4f', '#4fa260', '#2f7440'][i % 3];
    c.beginPath();
    c.ellipse(1047 + Math.sin(i * 1.7) * 24, 378 - (i % 3) * 14, 12, 27, Math.sin(i) * 0.5, 0, Math.PI * 2);
    c.fill();
  }

  // base shadow line of the counter
  const shadow = c.createLinearGradient(0, 596, 0, 660);
  shadow.addColorStop(0, 'rgba(50, 40, 20, 0.18)');
  shadow.addColorStop(1, 'rgba(50, 40, 20, 0)');
  c.fillStyle = shadow;
  c.fillRect(48, 596, W - 96, 64);

  return bg;
}

let backdrop = null;
let counterLayer = null;

function buildCounterLayer() {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');

  // ── main counter body
  c.save();
  c.shadowColor = 'rgba(50, 40, 20, 0.22)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
  c.fillStyle = '#fcfaf3';
  roundRect(c, 62, 470, 1150, 142, 14); c.fill();
  c.restore();
  c.strokeStyle = '#e6decd'; c.lineWidth = 2;
  roundRect(c, 62, 470, 1150, 142, 14); c.stroke();

  // wood lip
  c.fillStyle = '#d9c8a5';
  roundRect(c, 58, 458, 1158, 22, 8); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  c.fillRect(70, 462, 1134, 4);

  // front panels
  c.strokeStyle = 'rgba(120, 105, 75, 0.13)'; c.lineWidth = 1.5;
  for (let x = 250; x < 1200; x += 190) {
    c.beginPath(); c.moveTo(x, 496); c.lineTo(x, 596); c.stroke();
  }

  // green brand band
  const band = c.createLinearGradient(0, 580, 0, 604);
  band.addColorStop(0, '#0a8f48');
  band.addColorStop(1, '#006a35');
  c.fillStyle = band;
  c.fillRect(62, 580, 1150, 24);
  c.fillStyle = '#fce9a2';
  c.font = '900 11px "Trebuchet MS", sans-serif';
  c.letterSpacing = '4px';
  c.textAlign = 'center';
  c.fillText('MERCADONA · CADA VEZ MÁS CERCA', 700, 596);
  c.textAlign = 'left';

  // CAJA 3 plate
  c.fillStyle = '#123f2a';
  roundRect(c, 92, 512, 92, 50, 8); c.fill();
  c.fillStyle = '#f6e6b0';
  c.font = '900 10px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.fillText('CAJA', 138, 530);
  c.font = '900 26px "Trebuchet MS", sans-serif';
  c.fillText('3', 138, 554);
  c.textAlign = 'left';

  // ── belt
  c.fillStyle = '#2f3538';
  roundRect(c, BELT.x0, 484, BELT.x1 - BELT.x0, 56, 11); c.fill();
  c.fillStyle = '#9aa1a4';
  c.fillRect(BELT.x0, 482, BELT.x1 - BELT.x0, 6);
  c.fillRect(BELT.x0, 537, BELT.x1 - BELT.x0, 6);
  // belt end warning
  c.fillStyle = '#73322c';
  c.fillRect(BELT.x1 - 20, 490, 16, 46);
  c.fillStyle = '#f2b134';
  for (let i = 0; i < 3; i++) c.fillRect(BELT.x1 - 18, 494 + i * 14, 12, 6);

  // ── scanner tower
  c.fillStyle = '#d9dcde';
  roundRect(c, 896, 448, 128, 116, 12); c.fill();
  c.strokeStyle = '#c3c8cb'; c.lineWidth = 2;
  roundRect(c, 896, 448, 128, 116, 12); c.stroke();
  c.fillStyle = '#b9bfc3';
  roundRect(c, 902, 442, 116, 10, 4); c.fill();
  c.fillStyle = '#17251d';
  roundRect(c, 912, 466, 96, 42, 5); c.fill();
  c.fillStyle = '#7fe3a5';
  c.font = '900 10px "Trebuchet MS", sans-serif';
  c.fillText('MERCASCAN', 920, 482);
  c.font = '800 8px "Trebuchet MS", sans-serif';
  c.fillStyle = '#5ba97a';
  c.fillText('LISTO · CAJA 3', 920, 498);
  // lasers window
  c.fillStyle = '#161d19';
  roundRect(c, 899, 500, 9, 40, 3); c.fill();
  c.fillStyle = 'rgba(120, 255, 170, 0.25)';
  c.fillRect(900, 504, 6, 32);
  // keypad
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
    c.fillStyle = '#aeb5b8';
    roundRect(c, 925 + k * 22, 516 + r * 18, 16, 13, 3); c.fill();
  }
  // scanner feet
  c.fillStyle = '#a5acb0';
  c.fillRect(908, 556, 16, 14);
  c.fillRect(1000, 556, 16, 14);

  // ── card terminal (customer side, behind belt)
  c.fillStyle = '#3c4540';
  roundRect(c, 796, 428, 34, 48, 5); c.fill();
  c.fillStyle = '#9fe3b8';
  roundRect(c, 801, 433, 24, 14, 2); c.fill();
  c.fillStyle = '#667169';
  c.fillRect(801, 452, 24, 4);
  c.fillRect(801, 459, 24, 4);
  c.fillStyle = '#0d5b34';
  c.fillRect(801, 468, 24, 3);

  // ── bag stand
  c.strokeStyle = '#8d9490'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(1036, 444); c.lineTo(1036, 570); c.moveTo(1150, 444); c.lineTo(1150, 570); c.stroke();
  c.strokeStyle = '#a6ada9'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(1032, 448); c.lineTo(1154, 448); c.stroke();
  // hanging bags
  c.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(1052 + i * 6, 452);
    c.quadraticCurveTo(1040 + i * 6, 510 + i * 8, 1058 + i * 6, 536 + i * 6);
    c.lineTo(1126 - i * 4, 536 + i * 6);
    c.quadraticCurveTo(1142 - i * 4, 500 + i * 8, 1128 - i * 4, 452);
    c.closePath();
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.5)';
  c.beginPath(); c.moveTo(1058, 452); c.lineTo(1120, 452); c.lineTo(1118, 470); c.lineTo(1060, 470); c.closePath(); c.fill();
  // bag label
  c.fillStyle = '#007a3d';
  roundRect(c, 1062, 548, 62, 18, 4); c.fill();
  c.fillStyle = '#fff7dd';
  c.font = '800 8px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.fillText('BOLSAS', 1093, 560);
  c.textAlign = 'left';

  // ── coin tray / hygiene
  c.fillStyle = '#c8cfd2';
  roundRect(c, 1188, 448, 14, 50, 4); c.fill();
  c.fillStyle = '#a7b0b4';
  roundRect(c, 1190, 444, 10, 10, 3); c.fill();

  // ── little plant on counter left
  c.fillStyle = '#a8764e';
  roundRect(c, 196, 434, 26, 24, 4); c.fill();
  c.fillStyle = '#3f8a4f';
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.ellipse(209 + (i - 1) * 8, 424 - (i % 2) * 9, 6, 14, (i - 1) * 0.5, 0, Math.PI * 2);
    c.fill();
  }

  return cv;
}

function ensureScenery() {
  if (!backdrop || G.lastShopName !== shopTitle()) {
    backdrop = buildBackdrop();
    counterLayer = buildCounterLayer();
    G.lastShopName = shopTitle();
  }
}

/* ═════════════ PEOPLE ═════════════ */
function makeLook() {
  return {
    name: pick(CUSTOMER_NAMES),
    skin: pick(SKIN_TONES),
    hair: pick(HAIR_COLORS),
    hairStyle: irnd(0, 5),
    shirt: pick(SHIRT_COLORS),
    glasses: chance(0.18),
    beard: chance(0.15),
    earrings: chance(0.18),
    bagColor: pick(['#d9b56a', '#c96b6b', '#6b9ac9', '#7bb36b']),
    face: pick(['🙂', '😐', '🙃', '😊', '🤨']),
  };
}

function drawPersonFront(x, waistY, look, opts = {}) {
  const scale = opts.scale || 1;
  const mood = opts.mood || 'ok';
  const c = ctx;
  c.save();
  c.translate(x, waistY);
  c.scale(scale, scale);

  const bob = Math.sin((opts.t || 0) * 2.2 + (opts.phase || 0)) * 1.6;
  c.translate(0, bob);

  const shoulderY = -112;
  const hipY = 8;
  // torso
  c.fillStyle = look.shirt;
  roundRect(c, -36, shoulderY, 72, hipY - shoulderY + 6, 20); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.06)';
  roundRect(c, -36, -60, 72, 60, 18); c.fill();
  // collar
  c.fillStyle = '#fdfaf1';
  c.beginPath(); c.moveTo(-13, shoulderY + 2); c.lineTo(0, shoulderY + 18); c.lineTo(13, shoulderY + 2); c.closePath(); c.fill();

  // apron for staff
  if (opts.apron) {
    c.fillStyle = opts.apron;
    roundRect(c, -27, shoulderY + 26, 54, 78, 12); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    roundRect(c, -13, shoulderY + 38, 26, 12, 3); c.fill();
    c.fillStyle = opts.apron;
    c.font = '900 11px "Trebuchet MS", sans-serif';
    c.textAlign = 'center';
    c.fillText('M', 0, shoulderY + 48);
    c.textAlign = 'left';
  }

  // arms
  const armWave = opts.wave ? Math.sin((opts.t || 0) * 6) * 0.18 : 0;
  c.strokeStyle = look.shirt;
  c.lineWidth = 15;
  c.lineCap = 'round';
  c.beginPath(); c.moveTo(-31, shoulderY + 18); c.lineTo(-44, -34); c.stroke();
  c.beginPath(); c.moveTo(31, shoulderY + 18); c.lineTo(44, -34); c.stroke();
  // hands
  c.fillStyle = look.skin;
  c.beginPath(); c.arc(-44, -30 + Math.sin((opts.t || 0) * 2.5) * 1.5, 8, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(44, -30 + Math.sin((opts.t || 0) * 2.5 + 1) * 1.5, 8, 0, Math.PI * 2); c.fill();

  // neck
  c.fillStyle = look.skin;
  c.fillRect(-9, shoulderY - 10, 18, 16);

  // head
  const headY = shoulderY - 36;
  c.fillStyle = look.skin;
  c.beginPath(); c.arc(0, headY, 31, 0, Math.PI * 2); c.fill();
  // ears
  c.beginPath(); c.arc(-31, headY + 2, 6, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(31, headY + 2, 6, 0, Math.PI * 2); c.fill();

  // hair
  c.fillStyle = look.hair;
  if (look.hairStyle === 0) {
    c.beginPath(); c.arc(0, headY - 4, 32, Math.PI, 0); c.fill();
    c.fillRect(-31, headY - 10, 10, 14);
    c.fillRect(21, headY - 10, 10, 14);
  } else if (look.hairStyle === 1) {
    c.beginPath(); c.ellipse(0, headY - 6, 34, 30, 0, Math.PI, 0); c.fill();
    c.fillRect(-34, headY - 8, 12, 52);
    c.fillRect(22, headY - 8, 12, 52);
  } else if (look.hairStyle === 2) {
    c.beginPath(); c.arc(0, headY - 4, 31, Math.PI, 0); c.fill();
    c.beginPath(); c.arc(0, headY - 34, 13, 0, Math.PI * 2); c.fill();
  } else if (look.hairStyle === 3) {
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i / 6) * Math.PI;
      c.beginPath(); c.arc(Math.cos(a) * 26, headY - 8 + Math.sin(a) * 20, 12, 0, Math.PI * 2); c.fill();
    }
  } else if (look.hairStyle === 4) {
    c.beginPath(); c.arc(0, headY - 8, 30, Math.PI * 1.05, Math.PI * 1.95); c.fill();
    c.fillRect(-30, headY - 20, 8, 12);
  } else {
    // little cap
    c.fillStyle = '#f2b134';
    c.beginPath(); c.arc(0, headY - 9, 31, Math.PI, 0); c.fill();
    c.fillRect(-31, headY - 12, 62, 7);
    c.fillStyle = '#d69a1f';
    roundRect(c, 6, headY - 8, 30, 8, 4); c.fill();
    c.fillStyle = look.hair;
    c.fillRect(-30, headY - 6, 8, 16);
    c.fillRect(22, headY - 6, 8, 16);
  }

  // face
  c.fillStyle = '#2b241e';
  const eyeY = headY + 2;
  if (mood === 'angry') {
    c.lineWidth = 2.5; c.strokeStyle = '#2b241e';
    c.beginPath(); c.moveTo(-14, eyeY - 8); c.lineTo(-5, eyeY - 4); c.stroke();
    c.beginPath(); c.moveTo(14, eyeY - 8); c.lineTo(5, eyeY - 4); c.stroke();
  }
  c.beginPath(); c.arc(-10, eyeY, 2.6, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(10, eyeY, 2.6, 0, Math.PI * 2); c.fill();
  // mouth
  c.strokeStyle = '#7a4a3a'; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath();
  if (mood === 'angry') c.arc(0, headY + 21, 7, Math.PI * 1.15, Math.PI * 1.85);
  else if (mood === 'happy') c.arc(0, headY + 14, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  else c.arc(0, headY + 17, 8, 0.2 * Math.PI, 0.8 * Math.PI);
  c.stroke();
  // blush
  c.fillStyle = 'rgba(230, 120, 100, 0.18)';
  c.beginPath(); c.arc(-19, headY + 11, 6, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.arc(19, headY + 11, 6, 0, Math.PI * 2); c.fill();

  if (look.glasses) {
    c.strokeStyle = '#4a4038'; c.lineWidth = 2;
    c.beginPath(); c.arc(-10, eyeY, 8, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(10, eyeY, 8, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(-2, eyeY); c.lineTo(2, eyeY); c.stroke();
  }
  if (look.beard) {
    c.fillStyle = look.hair;
    c.beginPath(); c.arc(0, headY + 12, 18, 0.1 * Math.PI, 0.9 * Math.PI); c.fill();
  }
  if (look.earrings) {
    c.fillStyle = '#f2b134';
    c.beginPath(); c.arc(-31, headY + 8, 3, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(31, headY + 8, 3, 0, Math.PI * 2); c.fill();
  }

  if (opts.basket) {
    // small basket at the side
    c.save();
    c.translate(46, -34);
    c.rotate(-0.08);
    c.fillStyle = look.bagColor;
    c.beginPath();
    c.moveTo(-16, 0); c.lineTo(16, 0); c.lineTo(13, 24); c.lineTo(-13, 24); c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-14, 7); c.lineTo(14, 7); c.stroke();
    c.beginPath(); c.moveTo(-13, 14); c.lineTo(13, 14); c.stroke();
    c.strokeStyle = 'rgba(60,40,20,0.5)';
    c.beginPath(); c.arc(0, 0, 13, Math.PI, 0); c.stroke();
    c.restore();
  }

  c.restore();
}

function drawPlayer() {
  const c = ctx;
  const t = G.t;
  c.save();
  c.translate(PLAYER_X, 745);
  const bob = Math.sin(t * 1.8) * 2;
  c.translate(0, bob);
  // body / back view
  c.fillStyle = '#0a8f48';
  roundRect(c, -78, -150, 156, 150, 40); c.fill();
  c.fillStyle = '#fdfaf2';
  roundRect(c, -30, -160, 60, 52, 20); c.fill();
  c.fillStyle = '#006a35';
  c.fillRect(-78, -64, 156, 12);
  // apron straps
  c.strokeStyle = '#00532a'; c.lineWidth = 8;
  c.beginPath(); c.moveTo(-52, -150); c.lineTo(-38, -64); c.stroke();
  c.beginPath(); c.moveTo(52, -150); c.lineTo(38, -64); c.stroke();
  // head back
  c.fillStyle = '#6b4326';
  c.beginPath(); c.arc(0, -196, 44, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#3a2a1c';
  c.beginPath(); c.arc(0, -206, 42, Math.PI * 0.95, Math.PI * 2.05); c.fill();
  // cap
  c.fillStyle = '#007a3d';
  c.beginPath(); c.arc(0, -222, 40, Math.PI, 0); c.fill();
  c.fillRect(-40, -224, 80, 12);
  c.fillStyle = '#f2b134';
  c.beginPath(); c.arc(0, -224, 30, Math.PI, 0); c.fill();
  c.fillStyle = '#fdfaf2';
  c.font = '900 21px "Trebuchet MS", sans-serif';
  c.textAlign = 'center';
  c.fillText('M', 0, -218);
  c.textAlign = 'left';
  // raised hand with scanner gun hint
  c.fillStyle = '#d79a6c';
  c.beginPath(); c.arc(-96, -120 + Math.sin(t * 2.2) * 4, 14, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2f3538';
  roundRect(c, -114, -150, 22, 40, 8); c.fill();
  c.fillStyle = '#7fe3a5';
  c.fillRect(-111, -144, 16, 5);
  c.restore();
}

function drawHelper(t) {
  const x = 108, y = 736;
  drawPersonFront(x, y, { name: 'Tomás', skin: '#d79a6c', hair: '#4a3424', hairStyle: 0, shirt: '#f4f1e7', glasses: true }, { scale: 0.72, apron: '#0a8f48', t, mood: 'happy', phase: 2 });
  // name tag
  ctx.fillStyle = 'rgba(20,35,27,0.8)';
  roundRect(ctx, x - 33, 660, 66, 20, 6); ctx.fill();
  ctx.fillStyle = '#e8f6ec';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOMÁS', x, 674);
  ctx.textAlign = 'left';
}

function drawCat(t) {
  const x = 340 + (Math.sin(t * 0.18) * 0.5 + 0.5) * 210;
  const y = 133 + Math.sin(t * 1.4) * 2;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.font = '26px serif';
  ctx.textAlign = 'center';
  ctx.fillText('🐈', x, y);
  ctx.restore();
}
