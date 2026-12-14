/* ═══════════════════════════════════════════════════════════════
   RENDER — items, customers, effects, HUD, main loop
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ═════════════ EFFECTS ═════════════ */
function addFx(obj) {
  G.fx = G.fx || [];
  G.fx.push(Object.assign({ life: 1, maxLife: 1 }, obj));
}
function fxText(text, x, y, color = '#fff', size = 20, weight = 900) {
  addFx({ kind: 'text', text, x, y, color, size, weight, vy: -38, life: 1.1, maxLife: 1.1 });
}
function fxRing(x, y, color = '#7fe3a5', r1 = 60) {
  addFx({ kind: 'ring', x, y, color, r0: 12, r1, life: 0.45, maxLife: 0.45 });
}
function fxBurst(x, y, color = '#f2b134', n = 12) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rnd(40, 180);
    addFx({
      kind: 'particle', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      size: rnd(2, 5), color, life: rnd(0.4, 0.8), maxLife: 0.8, gravity: 320,
    });
  }
}
function fxEmoji(emoji, x, y, vy = -80, size = 24) {
  addFx({ kind: 'emoji', text: emoji, x, y, vy, size, life: 1.1, maxLife: 1.1, vx: rnd(-20, 20) });
}

function updateFx(dt) {
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 34);
  if (G.flash && G.flash.a > 0) G.flash.a = Math.max(0, G.flash.a - dt * 2.6);
  if (!G.fx) return;
  for (const f of G.fx) {
    f.life -= dt;
    if (f.kind === 'text' || f.kind === 'emoji') {
      f.y += (f.vy || 0) * dt;
      f.x += (f.vx || 0) * dt;
    } else if (f.kind === 'particle') {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += (f.gravity || 0) * dt;
      f.vx *= 0.99;
    }
  }
  G.fx = G.fx.filter((f) => f.life > 0);
}

function drawFx() {
  if (!G.fx) return;
  for (const f of G.fx) {
    const a = clamp(f.life / f.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = f.kind === 'text' ? Math.min(1, a * 1.6) : a;
    if (f.kind === 'text') {
      ctx.font = `${f.weight || 900} ${f.size || 20}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(15, 30, 20, 0.55)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    } else if (f.kind === 'emoji') {
      ctx.font = `${f.size || 24}px serif`;
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    } else if (f.kind === 'ring') {
      const t = 1 - a;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y, lerp(f.r0, f.r1, t), 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.kind === 'particle') {
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size || 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/* ═════════════ BELT / ITEMS ═════════════ */
function drawBeltDynamic(s) {
  const speed = s ? 82 : 26;
  const off = (G.t * speed) % 44;
  ctx.save();
  ctx.beginPath();
  ctx.rect(BELT.x0 + 8, 492, BELT.x1 - BELT.x0 - 16, 40);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = 12;
  for (let x = BELT.x0 - 60 + off; x < BELT.x1 + 60; x += 44) {
    ctx.beginPath();
    ctx.moveTo(x, 540);
    ctx.lineTo(x + 26, 486);
    ctx.stroke();
  }
  ctx.restore();

  // scanner status glow
  if (s) {
    const busy = s.scanCd > 0;
    const jam = s.jam > 0;
    ctx.save();
    ctx.fillStyle = jam ? 'rgba(226,59,59,0.85)' : busy ? 'rgba(242,177,52,0.9)' : 'rgba(127,227,165,0.9)';
    ctx.beginPath();
    ctx.arc(936, 460, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (busy && !jam) {
      ctx.strokeStyle = 'rgba(127,227,165,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(900, 496); ctx.lineTo(BELT.x1, 496);
      ctx.stroke();
    }
    if (s.scanFlash > 0) {
      ctx.globalAlpha = clamp(s.scanFlash * 2, 0, 1);
      ctx.strokeStyle = '#8dffb8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(900, 488); ctx.lineTo(BELT.x1 + 2, 488);
      ctx.moveTo(900, 538); ctx.lineTo(BELT.x1 + 2, 538);
      ctx.stroke();
      ctx.shadowColor = '#7fe3a5';
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(127,227,165,0.35)';
      ctx.fillRect(BELT.x1 - 6, 486, 8, 52);
      ctx.restore();
      ctx.save();
    }
    if (s.jam > 0) {
      ctx.font = '700 22px serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠️', 960, 436);
    }
    ctx.restore();
  }
}

function drawSweetZone(s) {
  const active = s && s.focusActive > 0;
  const pulse = 0.5 + Math.sin(G.t * 4) * 0.22;
  ctx.save();
  const grad = ctx.createLinearGradient(BELT.sweet0, 0, BELT.sweet1, 0);
  grad.addColorStop(0, 'rgba(80, 220, 130, 0)');
  grad.addColorStop(0.35, active ? `rgba(120, 190, 255, ${0.13 * pulse + 0.05})` : `rgba(80, 220, 130, ${0.12 * pulse + 0.04})`);
  grad.addColorStop(0.7, active ? `rgba(120, 190, 255, ${0.2 * pulse + 0.08})` : `rgba(80, 220, 130, ${0.18 * pulse + 0.07})`);
  grad.addColorStop(1, 'rgba(80, 220, 130, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(BELT.sweet0, 488, BELT.sweet1 - BELT.sweet0, 50);

  ctx.strokeStyle = active ? 'rgba(130, 200, 255, 0.5)' : `rgba(127, 227, 165, ${0.35 + pulse * 0.2})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(BELT.sweet0, 542);
  ctx.lineTo(BELT.sweet1, 542);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '800 9px "Trebuchet MS", sans-serif';
  ctx.fillStyle = active ? 'rgba(180, 225, 255, 0.75)' : 'rgba(160, 240, 190, 0.65)';
  ctx.textAlign = 'center';
  ctx.fillText('PERFECT ZONE', (BELT.sweet0 + BELT.sweet1) / 2, 556);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawItem(it) {
  const c = ctx;
  if (it.state === 'fallen') {
    const p = clamp(it.fallT / 0.6, 0, 1);
    c.save();
    c.globalAlpha = 1 - p * 0.7;
    c.translate(it.x, it.y + p * p * 190);
    c.rotate(p * 0.9);
    drawPackage(it, 0, 0, 1 - p * 0.3, false);
    c.restore();
    return;
  }
  if (it.state === 'fly') {
    const p = clamp(it.flyT / 0.34, 0, 1);
    const x = lerp(it.x, BAG_X, p);
    const y = lerp(BELT.y, 486, p) - Math.sin(p * Math.PI) * 45;
    c.save();
    c.globalAlpha = 1 - Math.max(0, p - 0.72) / 0.28;
    drawPackage(it, x, y, 1 - p * 0.45, false);
    c.restore();
    return;
  }

  const hover = G.hoverItem === it;
  const bob = Math.sin(G.t * 3.2 + it.phase) * 1.6;
  const inZone = it.x > BELT.sweet0 && it.x < BELT.sweet1;
  if (inZone) {
    c.save();
    c.globalAlpha = 0.35 + Math.sin(G.t * 6) * 0.12;
    c.strokeStyle = '#8dffb8';
    c.lineWidth = 2;
    roundRect(c, it.x - 33, BELT.y - 28 + bob, 66, 52, 10);
    c.stroke();
    c.restore();
  }
  if (it.checkT > 0) {
    c.save();
    c.font = '18px serif';
    c.textAlign = 'center';
    c.fillText('🔍', it.x, BELT.y - 42 + bob);
    c.restore();
  }
  drawPackage(it, it.x, BELT.y + bob, hover ? 1.06 : 1, hover);
}

function drawPackage(it, x, y, scale, hover) {
  const c = ctx;
  const w = 58, h = 46;
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  // shadow
  c.fillStyle = 'rgba(0,0,0,0.22)';
  c.beginPath();
  c.ellipse(0, h / 2 + 9, w * 0.4, 6, 0, 0, Math.PI * 2);
  c.fill();
  // body
  const g = c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, it.prod.c);
  g.addColorStop(1, shade(it.prod.c, -18));
  c.fillStyle = g;
  roundRect(c, -w / 2, -h / 2, w, h, 7);
  c.fill();
  c.strokeStyle = hover ? 'rgba(242,177,52,0.85)' : 'rgba(0,0,0,0.12)';
  c.lineWidth = hover ? 2.5 : 1.5;
  roundRect(c, -w / 2, -h / 2, w, h, 7);
  c.stroke();
  // label band
  c.fillStyle = 'rgba(255,255,255,0.7)';
  c.fillRect(-w / 2 + 4, -h / 2 + 5, w - 8, 9);
  // emoji
  c.font = '24px serif';
  c.textAlign = 'center';
  c.fillText(it.prod.e, 0, 12);
  // barcode
  c.fillStyle = 'rgba(30,35,32,0.65)';
  for (let i = 0; i < 6; i++) c.fillRect(-w / 2 + 6 + i * 4, h / 2 - 12, i % 2 ? 1 : 2, 8);
  c.fillStyle = 'rgba(30,35,32,0.55)';
  c.font = '700 6px "Trebuchet MS", sans-serif';
  c.textAlign = 'right';
  c.fillText(fmt(it.price).replace('€', ''), w / 2 - 5, h / 2 - 4);
  c.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

/* ═════════════ CUSTOMERS ═════════════ */
function patienceMood(p) {
  if (p > 0.65) return 'happy';
  if (p > 0.32) return 'ok';
  return 'angry';
}

function drawCustomers(s) {
  const list = s.customers || [];
  // waiting customers first (behind current visually)
  for (let i = list.length - 1; i >= 0; i--) {
    const cu = list[i];
    if (cu.leaving) continue;
    const isCurrent = i === 0 && !cu.walking;
    drawPersonFront(cu.x, COUNTER_TOP, cu.look, {
      t: G.t,
      phase: cu.phase,
      mood: patienceMood(cu.patience / cu.maxPatience),
      scale: isCurrent ? 1.04 : 0.95,
      basket: isCurrent,
      wave: false,
    });
    // queue patience bar
    if (!isCurrent && !cu.walking) {
      const pct = clamp(cu.patience / cu.maxPatience, 0, 1);
      const bx = cu.x - 31, by = 274;
      ctx.fillStyle = 'rgba(20, 32, 25, 0.55)';
      roundRect(ctx, bx, by, 62, 7, 4); ctx.fill();
      ctx.fillStyle = pct > 0.5 ? '#63d18c' : pct > 0.25 ? '#f2b134' : '#e23b3b';
      roundRect(ctx, bx + 1, by + 1, Math.max(3, 60 * pct), 5, 3); ctx.fill();
      // mood emoji
      ctx.font = '15px serif';
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.9;
      ctx.fillText(pct > 0.5 ? '🙂' : pct > 0.25 ? '😐' : '😠', cu.x, by - 8);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'left';
    }
  }

  // leaving customers (walking away toward the exit)
  for (const cu of s.leavers || []) {
    drawPersonFront(cu.x, COUNTER_TOP, cu.look, {
      t: G.t, phase: cu.phase, mood: cu.happy === false ? 'angry' : 'happy', scale: 0.95,
      basket: false, wave: cu.happy !== false,
    });
  }

  // current customer talking bubble
  const cur = list[0];
  if (cur && !cur.walking && !cur.leaving && G.screen === 'play') {
    drawSpeechBubble(s, cur);
  }
}

function drawSpeechBubble(s, cur) {
  const cx = cur.x;
  const remaining = (s.items || []).filter((i) => !i.scanned && i.state === 'belt').length;
  const total = s.customerTotal || 0;
  const paying = s.waitingPayment;
  let title = cur.look.name;
  let line1 = remaining > 0 ? `🛒 ${remaining} item${remaining === 1 ? '' : 's'} on the belt` : 'All scanned. Ready to pay.';
  if (paying) line1 = `Total ${fmt(total)} · ${cur.method === 'cash' ? '💵 cash' : '💳 card'}`;
  if (s.items && !s.items.length && !paying) line1 = '¡Hola! Just these, thanks.';

  const w = 244, h = 74;
  const x = clamp(cx - w / 2, 20, W - w - 20);
  const y = 148;
  ctx.save();
  ctx.shadowColor = 'rgba(20, 30, 22, 0.28)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = 'rgba(255, 252, 242, 0.97)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.restore();
  // tail
  ctx.fillStyle = 'rgba(255, 252, 242, 0.97)';
  ctx.beginPath();
  ctx.moveTo(cx - 10, y + h - 2);
  ctx.lineTo(cx + 2, y + h + 20);
  ctx.lineTo(cx + 16, y + h - 2);
  ctx.closePath();
  ctx.fill();

  // name
  ctx.fillStyle = '#1d2a23';
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  ctx.fillText(title, x + 14, y + 22);
  // method chip
  ctx.font = '13px serif';
  ctx.textAlign = 'right';
  ctx.fillText(cur.method === 'cash' ? '💵' : '💳', x + w - 13, y + 22);
  ctx.textAlign = 'left';
  // line
  ctx.fillStyle = '#5c685f';
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.fillText(line1, x + 14, y + 41);

  // patience bar
  const pct = clamp(cur.patience / cur.maxPatience, 0, 1);
  ctx.fillStyle = '#e7dfcd';
  roundRect(ctx, x + 14, y + 53, w - 28, 8, 4); ctx.fill();
  const col = pct > 0.55 ? '#37b96b' : pct > 0.28 ? '#e7a51f' : '#e23b3b';
  ctx.fillStyle = col;
  roundRect(ctx, x + 15, y + 54, Math.max(4, (w - 30) * pct), 6, 3); ctx.fill();
  ctx.fillStyle = pct > 0.28 ? '#77857b' : '#c0392b';
  ctx.font = '800 8px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(pct > 0.55 ? 'PATIENT' : pct > 0.28 ? 'GETTING IMPATIENT' : 'ANGRY!', x + w - 14, y + 69);
  ctx.textAlign = 'left';
}

/* ═════════════ INTRO / FLASH ═════════════ */
function drawIntro(s) {
  if (!s || s.intro <= 0) return;
  const t = s.intro;
  const num = Math.ceil(t / 0.8);
  const p = 1 - ((t / 2.4) % (0.8 / 2.4)) / 0.8;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 20, 13, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7f3e7';
  ctx.font = '900 15px "Trebuchet MS", sans-serif';
  ctx.letterSpacing = '6px';
  ctx.fillText(`DÍA ${save.day} · CAJA 3`, W / 2, 258);
  ctx.font = '900 128px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe08a';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 24;
  ctx.fillText(num > 0 ? String(num) : '¡YA!', W / 2, 390);
  ctx.shadowBlur = 0;
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#cfe8d9';
  ctx.fillText(`Goal: serve ${s.target} customers · keep them smiling`, W / 2, 440);
  ctx.strokeStyle = 'rgba(255,224,138,0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(W / 2, 355, 92, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(p, 0, 1));
  ctx.stroke();
  ctx.restore();
}

function drawFlash() {
  if (!G.flash || G.flash.a <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(G.flash.a, 0, 0.55);
  ctx.fillStyle = G.flash.color || '#e23b3b';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/* ═════════════ HUD ═════════════ */
let lastCombo = 0;
function updateHud() {
  const s = G.shift;
  const hud = $('#hud');
  if (!s || G.screen !== 'play') { return; }
  const rank = rankInfo();
  $('#hud-day').textContent = `DÍA ${save.day}`;
  $('#hud-rank').textContent = rank.name;
  const clockPct = clamp(s.time / s.duration, 0, 1);
  const totalMin = 9 * 60 + clockPct * 6 * 60;
  const hh = Math.floor(totalMin / 60);
  const mm = Math.floor(totalMin % 60);
  $('#hud-clock').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('#hud-goal').textContent = `${s.served} / ${s.target} served · ${s.queueLeft()} in queue`;
  $('#hud-shiftfill').style.width = (clockPct * 100).toFixed(1) + '%';
  $('#hud-money').textContent = fmt(save.money + s.tips);
  const sat = clamp(s.satisfaction, 0, 100);
  const satFill = $('#hud-satfill');
  satFill.style.width = sat + '%';
  satFill.classList.toggle('low', sat < 45);
  $('#hud-mood').textContent = sat > 70 ? '😊' : sat > 45 ? '😐' : sat > 25 ? '😟' : '😡';

  const combo = s.combo || 0;
  const cp = $('#hud-combo');
  if (combo >= 2) {
    cp.classList.remove('hidden');
    cp.textContent = `🔥 COMBO ×${combo}`;
    if (combo !== lastCombo) {
      cp.classList.remove('pulse');
      void cp.offsetWidth;
      cp.classList.add('pulse');
    }
  } else cp.classList.add('hidden');
  lastCombo = combo;

  const focusBtn = $('#hud-focus');
  if (rankIndex() >= 2) {
    focusBtn.classList.remove('hidden');
    const fill = $('#focus-fill');
    fill.style.width = clamp(s.focus, 0, 100) + '%';
    focusBtn.classList.toggle('ready', s.focus >= 100);
    $('.focus-label', focusBtn).textContent = s.focusActive > 0 ? 'FOCUS!' : 'FOCUS';
  } else focusBtn.classList.add('hidden');

  const hint = $('#hud-hint');
  let txt = 'Click items as they reach the green scanner zone';
  if (s.jam > 0) txt = '⚠️ Scanner jammed — click the scanner to fix it!';
  else if (s.scanCd > 0) txt = 'Scanning… wait for the green light';
  else if (s.rush > 0) txt = '🏃 Rush hour! The queue is growing';
  else if (s.time > s.duration - 10) txt = 'Last seconds of the shift!';
  hint.textContent = txt;
  hint.classList.toggle('hidden', s.intro > 0);
}

/* ═════════════ MAIN RENDER ═════════════ */
function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ensureScenery();

  const shake = G.shake || 0;
  if (shake > 0.2) {
    ctx.save();
    ctx.translate(rnd(-shake, shake), rnd(-shake, shake) * 0.6);
  }

  ctx.drawImage(backdrop, 0, 0, W, H);
  drawCat(G.t);

  const s = G.shift;
  if (s) {
    drawCustomers(s);
    ctx.drawImage(counterLayer, 0, 0, W, H);
    drawBeltDynamic(s);
    drawSweetZone(s);
    for (const it of s.items || []) drawItem(it);
    if (rankIndex() >= 4) drawHelper(G.t);
    drawPlayer();
    drawFx();
    drawIntro(s);
  } else {
    ctx.drawImage(counterLayer, 0, 0, W, H);
    drawBeltDynamic(null);
    drawSweetZone(null);
    if (rankIndex() >= 4 && save.branch !== 'own') drawHelper(G.t);
    drawPlayer();
    drawFx();
  }

  if (shake > 0.2) ctx.restore();
  drawFlash();
}

let lastTs = 0;
function frame(ts) {
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
  lastTs = ts;
  G.t += dt;
  if (G.screen === 'play') {
    try { updateGame(dt); } catch (e) { console.error(e); }
  }
  updateFx(dt);
  render();
  try { updateHud(); } catch (e) { /* ignore */ }
  requestAnimationFrame(frame);
}

resizeCanvas();
requestAnimationFrame(frame);
