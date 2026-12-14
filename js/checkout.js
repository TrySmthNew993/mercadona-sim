/* ═══════════════════════════════════════════════════════════════
   CHECKOUT — shift logic, scanning, payments, scoring
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ═════════════ SHIFT BOOT ═════════════ */
function startShift() {
  const day = save.day;
  const target = Math.min(9, 4 + Math.ceil(day / 2));
  const s = {
    time: 0,
    duration: SHIFT_SECONDS,
    intro: 2.4,
    target,
    served: 0,
    satisfaction: 72,
    tips: 0,
    sales: 0,
    combo: 0,
    bestCombo: 0,
    perfects: 0,
    scans: 0,
    misses: 0,
    abandons: 0,
    wrongChanges: 0,
    scanBase: 0.3 * Math.pow(0.88, upLvl('scanner')),
    scanCd: 0,
    scanFlash: 0,
    jam: 0,
    rush: 0,
    focus: upLvl('snack') * 22,
    focusActive: 0,
    tipFactor: 1,
    nextEvent: rnd(18, 28),
    customers: [],
    leavers: [],
    items: [],
    spawnCd: 0.8,
    maxQueue: 5,
    payDelay: 0,
    waitingPayment: false,
    closing: false,
    mystery: day >= 3 && chance(0.2),
    startSalary: rankInfo().salary,
    startRankIdx: rankIndex(),
    beltSpeed: (56 + Math.min(26, day * 2)) * (1 - 0.08 * upLvl('belt')),
    patienceCur: 26 - Math.min(9, day * 0.5),
    patienceWait: 56 - Math.min(16, day * 0.8),
    hint: '',
    queueLeft() { return Math.max(0, this.customers.length - 1); },
  };
  s.patienceCur *= Math.pow(0.88, upLvl('mat'));
  s.patienceWait *= Math.pow(0.85, upLvl('aura'));

  G.shift = s;
  G.payment = null;
  G.paused = false;
  G.pendingStory = null;
  $('#payment').classList.add('hidden');
  ensureScenery();
  showScreen('play');
  spawnCustomer(true);
  Sound.go();
}

function spawnCustomer(first = false) {
  const s = G.shift;
  if (!s || s.closing) return;
  const look = makeLook();
  const c = {
    look,
    x: first ? 420 : -90,
    patience: 100,
    maxPatience: 100,
    phase: rnd(0, 6.28),
    walking: true,
    itemsSpawned: false,
    method: chance(0.45) ? 'cash' : 'card',
    itemCount: 3 + irnd(0, 2) + (save.day >= 5 ? 1 : 0),
  };
  if (first) c.x = 620;
  s.customers.push(c);
  s.spawnCd = rnd(1.8, 3.4) * (s.rush > 0 ? 0.35 : 1);
}

function spawnItems(c) {
  const s = G.shift;
  const count = Math.min(6, c.itemCount);
  s.items = [];
  for (let i = 0; i < count; i++) {
    const prod = pick(PRODUCTS);
    const price = Math.round(prod.p * (1 + save.day * 0.008) * 100) / 100;
    s.items.push({
      prod,
      price,
      x: 166 - i * 106,
      y: BELT.y,
      phase: rnd(0, 6.28),
      state: 'belt',
      scanned: false,
      flyT: 0,
      fallT: 0,
    });
  }
  c.itemsSpawned = true;
  s.payDelay = 0;
  s.customerTotal = 0;
  s.tipFactor = 1;
  s.tipQuality = 1;
}

/* ═════════════ SCANNING ═════════════ */
function tryScan(item) {
  const s = G.shift;
  if (!s || s.waitingPayment || s.intro > 0) return;
  if (!item || item.state !== 'belt' || item.scanned) return;
  if (s.jam > 0) { Sound.busy(); return; }
  if (s.scanCd > 0) { Sound.busy(); return; }

  const perfect = item.x >= BELT.sweet0 && item.x <= BELT.sweet1;
  const price = item.price;

  item.scanned = true;
  item.state = 'fly';
  item.flyT = 0;
  s.scanCd = s.scanBase;
  s.scanFlash = 0.22;
  s.sales += price;
  s.scans += 1;
  s.customerTotal = (s.customerTotal || 0) + price;

  if (perfect) {
    s.perfects += 1;
    s.combo += 1;
    s.bestCombo = Math.max(s.bestCombo, s.combo);
    save.stats.bestCombo = Math.max(save.stats.bestCombo || 0, s.combo);
    s.satisfaction = clamp(s.satisfaction + 0.8, 0, 100);
    s.focus = clamp(s.focus + 7, 0, 100);
    s.tipFactor = Math.min(1.6, s.tipFactor + 0.09);
    fxText(`PERFECT ×${s.combo}`, item.x, BELT.y - 54, '#ffe08a', 21);
    fxRing(item.x, BELT.y, '#ffe08a', 48);
    fxText(`+${fmt(price)}`, 960, BELT.y - 46, '#bfffd4', 14, 800);
    Sound.perfect();
  } else {
    s.combo = 0;
    s.satisfaction = clamp(s.satisfaction + 0.18, 0, 100);
    s.focus = clamp(s.focus + 2.5, 0, 100);
    s.tipFactor = Math.min(1.6, s.tipFactor + 0.02);
    fxText(`+${fmt(price)}`, item.x, BELT.y - 40, '#d7ffe3', 15, 800);
    Sound.scan();
  }
  if (s.combo >= 25) unlock('combo25');
  if (s.tipFactor >= 1.5) fxRing(item.x, BELT.y, '#f2b134', 60);
}

function missItem(item) {
  const s = G.shift;
  if (!s || item.state !== 'belt') return;
  item.state = 'fallen';
  item.fallT = 0;
  s.misses += 1;
  s.combo = 0;
  s.tipFactor = Math.max(0.15, s.tipFactor - 0.35);
  s.satisfaction = clamp(s.satisfaction - 6.5, 0, 100);
  G.shake = 9;
  G.flash = { color: '#e23b3b', a: 0.32 };
  if (s.customers[0]) s.customers[0].patience = Math.max(0, s.customers[0].patience - 10);
  fxText('MISSED!', item.x + 10, BELT.y - 44, '#ff9b8e', 20);
  fxEmoji('💥', item.x, BELT.y - 10, -50, 22);
  Sound.error();
}

function fixJam() {
  const s = G.shift;
  if (!s || s.jam <= 0) return;
  s.jam = 0;
  s.scanCd = 0;
  toast('Scanner unjammed. The queue exhales.', 'green');
  fxText('FIXED!', 962, 440, '#8dffb8', 18);
  fxBurst(962, 470, '#8dffb8', 10);
  Sound.scan();
}

/* ═════════════ FOCUS ═════════════ */
function activateFocus() {
  const s = G.shift;
  if (!s || G.screen !== 'play' || G.payment || G.paused) return;
  if (rankIndex() < 2) { toast('Focus unlocks at Senior Cashier.', ''); return; }
  if (s.focus < 100) { Sound.busy(); return; }
  s.focus = 0;
  s.focusActive = 6;
  G.flash = { color: '#8fd3ff', a: 0.25 };
  fxBurst(640, 340, '#8fd3ff', 16);
  fxText('FOCUS MODE', 640, 300, '#bde7ff', 26);
  Sound.go();
}

/* ═════════════ MAIN UPDATE ═════════════ */
function updateGame(dt) {
  const s = G.shift;
  if (!s) return;

  if (G.payment) { updatePayment(dt); return; }
  if (G.paused) return;

  if (s.intro > 0) {
    const before = Math.ceil(s.intro / 0.8);
    s.intro -= dt;
    const after = Math.ceil(s.intro / 0.8);
    if (s.intro <= 0) Sound.go();
    else if (after !== before) Sound.tick();
    return;
  }

  s.time += dt;
  s.scanCd = Math.max(0, s.scanCd - dt);
  s.scanFlash = Math.max(0, s.scanFlash - dt);
  s.jam = Math.max(0, s.jam - dt);
  s.focusActive = Math.max(0, s.focusActive - dt);
  s.rush = Math.max(0, s.rush - dt);

  // ── shift clock / closing
  if (!s.closing && s.time >= s.duration) {
    s.closing = true;
    const waiting = s.customers.slice(1);
    for (const w of waiting) {
      pushLeaver(w);
      s.satisfaction = clamp(s.satisfaction - 1, 0, 100);
    }
    s.customers = s.customers.slice(0, 1);
    toast('Closing time! Let this last customer finish.', '');
    if (!s.customers.length) { endShift('time'); return; }
  }

  // ── random events
  s.nextEvent -= dt;
  if (s.nextEvent <= 0 && !s.closing && s.time > 8) {
    s.nextEvent = rnd(20, 34);
    if (chance(0.5)) {
      s.jam = 5;
      toast('⚠️ Scanner jammed! Click the scanner to fix it.', 'red');
      Sound.alarm();
    } else {
      s.rush = 9;
      s.spawnCd = 0;
      toast('🏃 Rush hour! Here they come…', 'gold');
      Sound.alarm();
    }
  }

  // ── spawn arrivals
  s.spawnCd -= dt * (s.focusActive > 0 ? 0.8 : 1);
  if (!s.closing && s.customers.length < s.maxQueue && s.spawnCd <= 0) spawnCustomer();

  // ── customers / patience / positions
  for (let i = 0; i < s.customers.length; i++) {
    const c = s.customers[i];
    const targetX = 620 - i * 118;
    if (c.x < targetX) c.x = Math.min(targetX, c.x + 230 * dt);
    else if (c.x > targetX) c.x = Math.max(targetX, c.x - 230 * dt);
    c.walking = Math.abs(c.x - targetX) > 2;

    if (i === 0 && c.walking) continue;

    if (i === 0) {
      if (!c.itemsSpawned) spawnItems(c);
      const unresolved = s.items.some((it) => it.state === 'belt');
      if (unresolved) {
        c.patience -= (100 / s.patienceCur) * dt * (s.focusActive > 0 ? 0.6 : 1);
      }
      if (c.patience <= 0) { abandonCurrent(); return; }
    } else if (!s.closing) {
      c.patience -= (100 / s.patienceWait) * dt * (s.rush > 0 ? 1.25 : 1) * (s.focusActive > 0 ? 0.7 : 1);
      if (c.patience <= 0) { abandonWaiting(i); return; }
    }
  }

  // ── helper Tomás
  if (rankIndex() >= 4 && s.customers[0]) {
    s.helperCd = (s.helperCd || 4) - dt;
    if (s.helperCd <= 0) {
      s.helperCd = 4.5;
      const target = s.items.find((i) => i.state === 'belt' && i.x > 600);
      if (target && s.scanCd <= 0 && s.jam <= 0) {
        target.scanned = true;
        target.state = 'fly';
        target.flyT = 0;
        s.scanCd = s.scanBase;
        s.scanFlash = 0.2;
        s.sales += target.price;
        s.scans += 1;
        s.customerTotal = (s.customerTotal || 0) + target.price;
        s.satisfaction = clamp(s.satisfaction + 0.1, 0, 100);
        fxText('Tomás +' + fmt(target.price), 1090, 610, '#a7e9bf', 13, 800);
        fxEmoji('🙋🏽', 108, 640, -35, 20);
        Sound.scan();
      }
    }
  }

  // ── items
  for (const it of s.items) {
    if (it.state === 'belt') {
      it.x += s.beltSpeed * dt * (s.focusActive > 0 ? 0.55 : 1);
      if (it.x >= BELT.x1 - 14) missItem(it);
    } else if (it.state === 'fly') {
      it.flyT += dt;
      if (it.flyT > 0.34) it.state = 'gone';
    } else if (it.state === 'fallen') {
      it.fallT += dt;
      if (it.fallT > 0.75) it.state = 'gone';
    }
  }
  s.items = s.items.filter((it) => it.state !== 'gone');

  // ── leavers
  for (const l of s.leavers) l.x += 240 * dt;
  s.leavers = s.leavers.filter((l) => l.x < 1360);

  // ── payment timing
  if (!s.waitingPayment && s.customers[0] && s.customers[0].itemsSpawned) {
    const pending = s.items.some((it) => it.state === 'belt');
    if (!pending) {
      s.payDelay += dt;
      if (s.payDelay >= 0.45) beginPayment();
    }
  }

  // ── low satisfaction
  if (s.satisfaction <= 0) { endShift('satisfaction'); return; }

  // ── closing finished
  if (s.closing && !s.customers.length) { endShift('time'); return; }
}

/* ═════════════ CUSTOMER EXITS ═════════════ */
function pushLeaver(c, happy = true) {
  const s = G.shift;
  if (!s) return;
  s.leavers.push({
    x: c.x,
    look: c.look,
    phase: c.phase,
    leaving: true,
    walking: false,
    patience: c.patience,
    maxPatience: c.maxPatience,
    method: c.method,
    happy,
  });
}

function abandonCurrent() {
  const s = G.shift;
  const c = s.customers[0];
  if (!c) return;
  s.customers.shift();
  pushLeaver(c, false);
  s.items = [];
  s.customerTotal = 0;
  s.waitingPayment = false;
  s.payDelay = 0;
  s.abandons += 1;
  s.combo = 0;
  s.tipFactor = 0.15;
  s.satisfaction = clamp(s.satisfaction - 14, 0, 100);
  G.flash = { color: '#e23b3b', a: 0.3 };
  G.shake = 8;
  toast(`${c.look.name} gave up and left the queue. Ouch.`, 'red');
  Sound.bad();
}

function abandonWaiting(index) {
  const s = G.shift;
  const c = s.customers[index];
  if (!c) return;
  s.customers.splice(index, 1);
  pushLeaver(c, false);
  s.abandons += 1;
  s.satisfaction = clamp(s.satisfaction - 9, 0, 100);
  G.flash = { color: '#e23b3b', a: 0.2 };
  toast(`${c.look.name} was tired of waiting and left.`, 'red');
  Sound.bad();
}

function finishCurrentCustomer() {
  const s = G.shift;
  const c = s.customers.shift();
  if (c) pushLeaver(c, true);
  s.items = [];
  s.customerTotal = 0;
  s.waitingPayment = false;
  s.payDelay = 0;
  s.tipFactor = 1;
  if (s.closing && !s.customers.length) endShift('time');
}

/* ═════════════ PAYMENT ═════════════ */
function beginPayment() {
  const s = G.shift;
  const c = s.customers[0];
  if (!c) return;
  const total = s.customerTotal || 0;
  if (total <= 0.01) {
    toast('Nothing was scanned… the customer leaves in silence.', 'red');
    s.satisfaction = clamp(s.satisfaction - 10, 0, 100);
    s.items = [];
    finishCurrentCustomer();
    return;
  }
  s.waitingPayment = true;
  openPayment(c, Math.round(total * 100) / 100);
}

function openPayment(customer, total) {
  const method = customer.method;
  const totalCents = Math.round(total * 100);
  const changeCents = method === 'cash'
    ? (() => {
        const bills = [500, 1000, 2000, 5000, 10000];
        const bill = bills.find((b) => b > totalCents) || Math.ceil(totalCents / 1000) * 1000;
        return bill - totalCents;
      })()
    : 0;
  const pay = {
    customer,
    method,
    total,
    totalCents: Math.round(total * 100),
    changeCents,
    givenCents: 0,
    timeLeft: method === 'card' ? 11 : 16,
    maxTime: method === 'card' ? 11 : 16,
    attempts: 0,
    tipFactor: 1,
    resolved: false,
    closeAt: 0,
    cardPos: 0,
    cardDir: 1,
    zoneHalf: 0.13 + upLvl('card') * 0.05,
    autoUsed: false,
  };
  G.payment = pay;

  const top = `
    <div class="pay-avatar">${method === 'cash' ? '💵' : '💳'}</div>
    <div class="pay-who"><small>PAYING NOW</small><strong>${esc(customer.look.name)}</strong></div>
    <div class="pay-method"><small>TOTAL</small><strong>${fmt(total)}</strong></div>
  `;
  $('#pay-top').innerHTML = top;
  $('#payment').classList.remove('hidden');
  $('#pay-timer-fill').style.width = '100%';

  if (method === 'card') renderCardBody();
  else renderCashBody();

  Sound.card();
}

function renderCardBody() {
  const pay = G.payment;
  const zoneW = pay.zoneHalf * 200;
  const zoneLeft = 50 - pay.zoneHalf * 100;
  $('#pay-body').innerHTML = `
    <div class="pay-instruction">Tap the card when the marker hits the green zone</div>
    <div class="timing">
      <div class="timing-zone" style="left:${zoneLeft}%;width:${zoneW}%"></div>
      <div class="timing-marker" id="timing-marker" style="left:50%"></div>
    </div>
    <div class="card-reader"><span class="reader-icon">💳</span><span style="font-size:12px;color:#6d7a72;font-weight:700">PayWave · ${esc(pay.customer.look.name)}</span></div>
    <button class="btn btn-primary pay-btn" id="btn-tap-card">TAP CARD</button>
    <div class="pay-sub">Or press <span class="kbd">SPACE</span> · attempt <span id="card-attempt">1</span>/3</div>
  `;
  $('#btn-tap-card').addEventListener('click', tapCard);
}

function tapCard() {
  const s = G.shift;
  const pay = G.payment;
  if (!s || !pay || pay.method !== 'card' || pay.resolved) return;
  const inZone = Math.abs(pay.cardPos - 0.5) <= pay.zoneHalf;
  if (inZone) {
    pay.tipFactor = clamp(1 - pay.attempts * 0.12, 0.4, 1);
    resolvePayment(pay.attempts === 0 ? 'exact' : 'good', 'card');
  } else {
    pay.attempts += 1;
    pay.tipFactor = clamp(pay.tipFactor - 0.16, 0.25, 1);
    s.satisfaction = clamp(s.satisfaction - 1.2, 0, 100);
    Sound.error();
    const box = $('.payment-box');
    box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
    if (pay.attempts >= 3) {
      pay.tipFactor = 0.3;
      resolvePayment('sloppy', 'card');
    } else {
      const a = $('#card-attempt');
      if (a) a.textContent = String(pay.attempts + 1);
      pay.cardPos = pay.cardPos < 0.5 ? 0.18 : 0.82;
    }
  }
}

function renderCashBody() {
  const pay = G.payment;
  const bills = [500, 1000, 2000, 5000, 10000];
  const bill = bills.find((b) => b > pay.totalCents) || Math.ceil(pay.totalCents / 1000) * 1000;
  pay.billCents = bill;
  const change = pay.changeCents;
  const denoms = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000];
  const suggested = smartSuggestion(change);
  const buttons = denoms.map((d) => {
    const isBill = d >= 500;
    const label = d < 100 ? `${d}¢` : fmt(d / 100).replace('.00', '');
    return `<button class="denom ${isBill ? 'bill' : ''} ${d === suggested ? 'suggested' : ''}" data-cents="${d}">${label}</button>`;
  }).join('');

  $('#pay-body').innerHTML = `
    <div class="pay-instruction">Count the change by clicking coins & bills</div>
    <div class="cash-summary">
      <div class="cash-cell"><small>CUSTOMER GIVES</small><strong>${fmt(bill / 100)}</strong></div>
      <div class="cash-cell hot"><small>CHANGE DUE</small><strong>${fmt(change / 100)}</strong></div>
    </div>
    <div class="denoms" id="denoms">${buttons}</div>
    <div class="cash-given-row">
      <span>In hand: <strong id="cash-given">€0.00</strong></span>
      <button class="btn ghost" id="btn-clear-change" style="padding:6px 12px;font-size:11px;box-shadow:none;background:#f1ede0;color:#1d2a23;border:1px solid #e2dac8">Clear</button>
    </div>
    ${upLvl('drawer') > 0 ? `<button class="btn pay-btn" id="btn-auto-change" style="background:#e8f2e9;border:1px solid #c3ddc9;color:#205a3b;box-shadow:none;font-size:12px">🧾 Smart drawer: give exact change (once)</button>` : ''}
    <div class="pay-sub">Click amounts to add them. Exact change = bigger tip!</div>
  `;

  $$('#denoms .denom').forEach((b) => b.addEventListener('click', () => cashAdd(Number(b.dataset.cents))));
  $('#btn-clear-change').addEventListener('click', () => { pay.givenCents = 0; updateCashGiven(); });
  const auto = $('#btn-auto-change');
  if (auto) auto.addEventListener('click', () => {
    if (pay.autoUsed) return;
    pay.autoUsed = true;
    pay.givenCents = pay.changeCents;
    updateCashGiven();
    resolvePayment('exact', 'cash');
  });
}

function smartSuggestion(change) {
  if (upLvl('drawer') <= 0) return 0;
  const denoms = [2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
  const d = denoms.find((x) => x <= change);
  return d || 0;
}

function cashAdd(cents) {
  const s = G.shift;
  const pay = G.payment;
  if (!s || !pay || pay.method !== 'cash' || pay.resolved) return;
  pay.givenCents += cents;
  Sound.coin();
  updateCashGiven();
  if (pay.givenCents === pay.changeCents) {
    resolvePayment('exact', 'cash');
  } else if (pay.givenCents > pay.changeCents) {
    s.wrongChanges += 1;
    s.satisfaction = clamp(s.satisfaction - 1.5, 0, 100);
    pay.tipFactor = clamp(pay.tipFactor - 0.18, 0.2, 1);
    const row = $('.cash-given-row');
    if (row) { row.classList.add('shake'); setTimeout(() => row.classList.remove('shake'), 340); }
    Sound.error();
    setTimeout(() => { pay.givenCents = 0; updateCashGiven(); }, 380);
  }
}

function updateCashGiven() {
  const pay = G.payment;
  if (!pay) return;
  const el = $('#cash-given');
  if (el) el.textContent = fmt(pay.givenCents / 100);
  const hint = $('#cash-hint');
}

function updatePayment(dt) {
  const pay = G.payment;
  if (!pay) return;
  if (pay.resolved) {
    pay.closeAt -= dt;
    if (pay.closeAt <= 0) closePayment();
    return;
  }
  pay.timeLeft -= dt;
  const fill = $('#pay-timer-fill');
  if (fill) fill.style.width = clamp((pay.timeLeft / pay.maxTime) * 100, 0, 100) + '%';
  if (pay.timeLeft <= 0) {
    resolvePayment('sloppy', pay.method);
    return;
  }
  if (pay.method === 'card') {
    pay.cardPos += pay.cardDir * dt * 1.22;
    if (pay.cardPos > 0.95) { pay.cardPos = 0.95; pay.cardDir = -1; }
    if (pay.cardPos < 0.05) { pay.cardPos = 0.05; pay.cardDir = 1; }
    const marker = $('#timing-marker');
    if (marker) marker.style.left = (pay.cardPos * 100) + '%';
  }
}

function resolvePayment(kind, method) {
  const s = G.shift;
  const pay = G.payment;
  if (!s || !pay || pay.resolved) return;
  pay.resolved = true;
  const total = pay.total;

  let tipFactor = pay.tipFactor;
  if (method === 'cash') {
    if (kind === 'exact') { tipFactor += 0.35; s.statsCashPerfect = (s.statsCashPerfect || 0) + 1; }
  } else {
    if (kind === 'exact') tipFactor += 0.25;
  }
  if (kind === 'sloppy') tipFactor *= 0.3;

  const rankBonus = rankIndex() >= 5 ? 1.1 : 1;
  const charm = 1 + 0.2 * upLvl('charm');
  let tip = total * 0.12 * clamp(tipFactor, 0.15, 1.9) * rankBonus * charm;
  if (kind === 'exact') tip += method === 'cash' ? 1.2 : 0.8;
  tip = Math.min(tip, total * 0.55);
  tip = Math.round(tip * 100) / 100;
  s.tips += tip;
  if (kind !== 'sloppy') s.satisfaction = clamp(s.satisfaction + 1.4, 0, 100);
  else s.satisfaction = clamp(s.satisfaction - 3, 0, 100);

  if (method === 'cash') {
    if (kind === 'exact') {
      save.stats.cashPerfect += 1;
      if (save.stats.cashPerfect >= 10) unlock('change10');
    }
    Sound.cash();
  } else {
    Sound.card();
  }
  if (tip > 0) { Sound.coin(); fxEmoji('🪙', 640, 400, -80, 26); }

  const names = {
    exact: method === 'cash' ? '¡Cambio perfecto!' : 'First-tap magic!',
    good: 'Payment accepted',
    sloppy: 'Well… it went through',
  };
  $('#pay-body').innerHTML = `
    <div class="pay-ok">
      <div class="big">${kind === 'sloppy' ? '😅' : method === 'cash' ? '🪙' : '💳'}</div>
      <h3>${names[kind]}</h3>
      <p>${esc(pay.customer.look.name)} ${method === 'cash' ? 'counts the coins and smiles' : 'takes the receipt and smiles'}</p>
      ${tip > 0 ? `<div class="tip-pop">+${fmt(tip)} tip</div>` : `<div class="pay-sub" style="margin-top:8px">No tip this time.</div>`}
    </div>
  `;
  pay.closeAt = 1.35;
  if (method === 'cash' && kind === 'exact') fxBurst(640, 330, '#f2b134', 18);
}

function closePayment() {
  const s = G.shift;
  G.payment = null;
  $('#payment').classList.add('hidden');
  if (!s) return;
  s.served += 1;
  save.stats.served += 1;
  s.satisfaction = clamp(s.satisfaction + 0.6, 0, 100);
  finishCurrentCustomer();
  if (s.closing && !s.customers.length) endShift('time');
}

/* ═════════════ SHIFT END ═════════════ */
function endShift(reason) {
  const s = G.shift;
  if (!s) return;
  G.shift = null;
  G.payment = null;
  G.paused = false;
  $('#payment').classList.add('hidden');

  const met = s.served >= s.target;
  const sat = clamp(s.satisfaction, 0, 100);
  const stars = !met ? 0 : (sat >= 80 && s.abandons === 0) ? 3 : sat >= 60 ? 2 : 1;
  const bonus = stars === 3 ? 50 : stars === 2 ? 25 : stars === 1 ? 10 : 0;
  const mysteryPass = s.mystery && sat >= 80 && s.wrongChanges === 0;
  const mysteryBonus = mysteryPass ? 60 : 0;
  const salary = s.startSalary;
  const tips = Math.round(s.tips * 100) / 100;
  const xp = s.served * 9 + s.perfects * 2 + stars * 28 + (met ? 15 : 0) + (mysteryPass ? 20 : 0);

  save.money = Math.round((save.money + tips + salary + bonus + mysteryBonus) * 100) / 100;
  save.stats.shifts += 1;
  save.stats.perfects += s.perfects;
  save.stats.misses += s.misses;
  save.stats.revenue += s.sales;
  save.stats.bestCombo = Math.max(save.stats.bestCombo, s.bestCombo);
  if (stars === 3) save.stats.star3 += 1;
  if (mysteryPass) { save.stats.mystery += 1; unlock('mystery'); }
  const prevRankIdx = rankIndex();
  save.xp += xp;
  const newRankIdx = rankIndex();
  persist();

  if (save.stats.shifts >= 1) unlock('first');
  if (stars === 3) unlock('star3');
  if (newRankIdx >= 5) unlock('manager');

  const result = {
    reason,
    served: s.served,
    target: s.target,
    satisfaction: sat,
    stars,
    bonus,
    salary,
    tips,
    mysteryPass,
    mysteryBonus,
    sales: s.sales,
    perfects: s.perfects,
    scans: s.scans,
    misses: s.misses,
    abandons: s.abandons,
    wrongChanges: s.wrongChanges,
    xp,
    met,
    prevRankIdx,
    newRankIdx,
    promoted: newRankIdx > prevRankIdx ? RANKS[newRankIdx] : null,
    totalEarned: tips + salary + bonus + mysteryBonus,
    day: save.day,
  };

  G.lastResult = result;
  G.pendingStory = pickPendingStory();

  Sound.levelup();
  showResult(result);
}

/* ═════════════ INPUT ═════════════ */
let pointerDownAt = 0;
canvas.addEventListener('pointermove', (ev) => {
  const p = canvasPoint(ev);
  G.mouse.x = p.x; G.mouse.y = p.y;
  if (G.screen !== 'play' || G.payment || G.paused) { canvas.style.cursor = 'default'; return; }
  let hover = null;
  const s = G.shift;
  if (s) {
    for (let i = s.items.length - 1; i >= 0; i--) {
      const it = s.items[i];
      if (it.state !== 'belt') continue;
      if (Math.abs(p.x - it.x) < 38 && Math.abs(p.y - BELT.y) < 36) { hover = it; break; }
    }
  }
  G.hoverItem = hover;
  canvas.style.cursor = hover ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (ev) => {
  Sound.init();
  if (G.screen !== 'play' || G.payment || G.paused) return;
  const s = G.shift;
  if (!s) return;
  const p = canvasPoint(ev);
  pointerDownAt = performance.now();

  if (s.jam > 0 && p.x > 880 && p.x < 1030 && p.y > 410 && p.y < 590) { fixJam(); return; }
  if (s.intro > 0) return;

  for (let i = s.items.length - 1; i >= 0; i--) {
    const it = s.items[i];
    if (it.state !== 'belt') continue;
    if (Math.abs(p.x - it.x) < 42 && Math.abs(p.y - BELT.y) < 44) { tryScan(it); return; }
  }
});

canvas.addEventListener('pointerleave', () => { G.hoverItem = null; });

document.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space') {
    if (G.payment && G.payment.method === 'card' && !G.payment.resolved) { ev.preventDefault(); tapCard(); return; }
    if (G.screen === 'play' && !G.payment && !G.paused) { ev.preventDefault(); activateFocus(); return; }
  }
  if (ev.key === 'Escape') {
    if (G.payment) return;
    if (G.screen === 'play') { ev.preventDefault(); togglePause(); }
  }
  if (ev.key === 'm' || ev.key === 'M') { setSoundEnabled(!save.sound); }
});

/* ═════════════ PAUSE ═════════════ */
function togglePause() {
  if (G.screen !== 'play') return;
  if (G.paused) {
    G.paused = false;
    closeModal();
    return;
  }
  G.paused = true;
  const s = G.shift;
  openModal(`
    <h2>Break time ☕</h2>
    <p>The belt is paused. The queue is judging you silently.</p>
    <div class="upgrade-grid" style="grid-template-columns:1fr 1fr;margin-top:14px">
      <button class="btn" id="m-resume">Resume</button>
      <button class="btn ghost" id="m-sound">${save.sound ? '🔊 Sound on' : '🔇 Sound off'}</button>
    </div>
    <div class="modal-actions">
      <button class="btn" id="m-quit" style="background:#fff0ed;border:1px solid #f0c9c1">End shift early</button>
    </div>
    <p style="margin-top:16px;font-size:11.5px;color:#8a968e">Tip: <span class="kbd">Space</span> activates Focus once you unlock it. <span class="kbd">Esc</span> opens this menu.</p>
  `, () => {
    $('#m-resume').addEventListener('click', togglePause);
    $('#m-sound').addEventListener('click', () => { setSoundEnabled(!save.sound); togglePause(); });
    $('#m-quit').addEventListener('click', () => {
      closeModal();
      G.paused = false;
      if (G.shift) endShift('quit');
    });
  });
}
