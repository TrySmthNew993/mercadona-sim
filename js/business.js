/* ═══════════════════════════════════════════════════════════════
   BUSINESS — Mi Mercado, the tiny shop tycoon
   ═══════════════════════════════════════════════════════════════ */
'use strict';

function initBusiness() {
  if (save.business) return;
  const startingCash = 450 + Math.min(300, Math.floor(save.money * 0.4));
  save.branch = 'own';
  save.business = {
    name: 'Mi Mercado',
    day: 1,
    cash: startingCash,
    stores: 1,
    shelves: 2,
    staff: 2,
    stock: 120,
    price: 1,
    rep: 55,
    adBoost: 0,
    pendingEvent: null,
    totalRevenue: 0,
    totalDays: 0,
    log: [
      { text: '🗝️ You get the keys to your aunt\'s dusty corner shop on Calle Mayor.', cls: 'good' },
      { text: `💶 Starting capital: ${fmt(startingCash)} — half savings, half a very generous aunt.`, cls: '' },
      { text: '🏪 Two shelves, two staff, one dream. Open the doors when you\'re ready.', cls: 'good' },
    ],
  };
  save.started = true;
  unlock('ownshop');
  persist();
}

function showBusiness() {
  if (!save.business) initBusiness();
  if (!save.business) return;
  G.shift = null;
  G.payment = null;
  G.paused = false;
  showScreen('business');
  ensureScenery();
  renderBusiness();
}

function bizStoreCost(b) { return 1800 + (b.stores - 1) * 900; }
function bizShelfCost(b) { return 300 + Math.max(0, b.shelves - 2) * 60; }
function bizHireCost(b) { return 130 + Math.max(0, b.staff - 2) * 40; }

function renderBusiness() {
  const b = save.business;
  if (!b) return;
  $('#biz-name').textContent = b.name;
  $('#biz-day-eyebrow').textContent = b.day;
  $('#biz-day').textContent = `Día ${b.day}`;
  $('#biz-cash').textContent = fmt0(b.cash);
  $('#biz-personal').textContent = `Personal: ${fmt(save.money)}`;

  const adTxt = b.adBoost > 0 ? ` · 📣 ${b.adBoost}d buzz` : '';
  $('#biz-stats').innerHTML = [
    { l: 'STORES', v: b.stores, s: 'Calle Mayor & beyond' },
    { l: 'SHELVES', v: b.shelves, s: 'more variety' },
    { l: 'STAFF', v: b.staff, s: `${fmt(b.staff * 35)}/day` },
    { l: 'REPUTATION', v: `${Math.round(b.rep)}<span style="font-size:12px">/100</span>`, s: adTxt ? 'buzz active' : 'word of mouth' },
    { l: 'STOCK', v: `${Math.max(0, Math.round(b.stock))}`, s: 'units on shelves' },
  ].map((s) => `<div class="biz-stat"><small>${s.l}</small><strong>${s.v}</strong><span class="sub" style="font-size:10px;color:#6d7a72;font-weight:700">${s.s}</span></div>`).join('');

  const opening = G.bizRunning;
  const storeCost = bizStoreCost(b);
  const shelfCost = bizShelfCost(b);
  const hireCost = bizHireCost(b);
  const actions = [
    { act: 'stock', title: '+100 stock', desc: 'Fill the shelves', price: 140, dis: b.cash < 140 },
    { act: 'hire', title: '+1 cashier', desc: `Salary ${fmt(35)}/day`, price: hireCost, dis: b.cash < hireCost },
    { act: 'shelf', title: '+1 shelf', desc: 'More variety, more customers', price: shelfCost, dis: b.cash < shelfCost },
    { act: 'ads', title: 'Run ads', desc: 'Buzz for 3 days · +rep', price: 150, dis: b.cash < 150 },
    { act: 'invest', title: 'Invest savings', desc: '€100 from your wallet', price: 100, dis: save.money < 100 },
    { act: 'store', title: b.stores >= 3 ? 'Open another store' : 'Open new store', desc: `Store n.º ${b.stores + 1} · bigger demand`, price: storeCost, dis: b.cash < storeCost },
  ];
  $('#biz-actions').innerHTML = actions.map((a) => `
    <button class="biz-action" data-act="${a.act}" ${a.dis || opening ? 'disabled' : ''}>
      <b>${a.title}</b>
      <small>${a.desc}</small>
      <span class="price">${a.act === 'invest' ? 'from wallet' : fmt(a.price)}</span>
    </button>
  `).join('');

  const priceEl = $('#biz-price');
  priceEl.value = b.price;
  const priceLabel = b.price <= 0.94 ? 'bargain basement' : b.price <= 1.04 ? 'normal' : b.price <= 1.14 ? 'a bit premium' : 'tourist prices';
  $('#biz-price-label').textContent = `${priceLabel} (×${b.price.toFixed(2)})`;

  const openBtn = $('#btn-open-store');
  if (opening) {
    openBtn.textContent = 'OPENING THE DOORS…';
    openBtn.disabled = true;
  } else if (b.pendingEvent) {
    openBtn.textContent = 'HANDLE THE SITUATION FIRST ↑';
    openBtn.disabled = true;
  } else {
    openBtn.textContent = 'OPEN THE STORE ▶';
    openBtn.disabled = false;
  }
  $('#btn-work-shift').disabled = opening || !!b.pendingEvent;

  renderBizReport(b);
  renderBizEvent(b);

  const goals = [
    { done: b.stores >= BIZ_GOAL.stores, txt: `🏪 ${b.stores}/${BIZ_GOAL.stores} stores` },
    { done: b.rep >= BIZ_GOAL.rep, txt: `⭐ ${Math.round(b.rep)}/${BIZ_GOAL.rep} reputation` },
    { done: b.cash >= BIZ_GOAL.cash, txt: `💶 ${fmt0(b.cash)}/${fmt0(BIZ_GOAL.cash)} cash` },
  ];
  $('#biz-vision').innerHTML = `<b>Vision board:</b> ` + goals.map((g) => `${g.done ? '✅' : '⬜'} ${g.txt}`).join(' &nbsp;·&nbsp; ');
  const ready = goals.every((g) => g.done);
  $('#btn-biz-ending').classList.toggle('hidden', !ready);
  if (ready) $('#btn-biz-ending').textContent = 'Sign the empire papers ✒️';
}

function renderBizReport(b) {
  const wrap = $('#biz-report');
  const lines = (b.log || []).slice(-10);
  if (!lines.length) {
    wrap.innerHTML = `<p class="report-empty">The diary is empty. Open the store to see how the day goes.</p>`;
    return;
  }
  wrap.innerHTML = lines.map((l) => `<div class="report-line ${l.cls || ''}">${l.text}</div>`).join('');
  wrap.scrollTop = wrap.scrollHeight;
}

function renderBizEvent(b) {
  const ev = b.pendingEvent;
  const box = $('#biz-event');
  if (!ev) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.classList.remove('hidden');

  if (ev.type === 'inspection') {
    box.innerHTML = `
      <h4>🧑‍⚖️ Health inspection!</h4>
      <p>Señor inspector found a suspiciously creative interpretation of the cold-chain rules. Pay the fine, or take the reputation hit.</p>
      <div class="row">
        <button class="btn" data-eact="inspection-pay" ${b.cash < 120 ? 'disabled' : ''}>Pay €120 fine</button>
        <button class="btn ghost" data-eact="inspection-risk">Risk it (rep −10)</button>
      </div>
    `;
  } else if (ev.type === 'bank') {
    box.innerHTML = `
      <h4>🏦 The bank is calling</h4>
      <p>The till is in the red (${fmt(b.cash)}). You need to make a call before the next sunrise.</p>
      <div class="row">
        <button class="btn" data-eact="bank-loan">Take a €1,000 loan (rep −4)</button>
        ${b.shelves > 1 ? `<button class="btn ghost" data-eact="bank-sell">Sell a shelf (+€200)</button>` : ''}
        <button class="btn ghost" data-eact="bank-quit">Return to Mercadona</button>
      </div>
    `;
  }
}

/* ═════════════ ACTIONS ═════════════ */
function bizAction(act) {
  const b = save.business;
  if (!b || G.bizRunning || b.pendingEvent) return;
  let toastMsg = '';

  if (act === 'stock') {
    if (b.cash < 140) return;
    b.cash -= 140; b.stock += 100;
    toastMsg = '📦 +100 units of stock delivered.';
    Sound.coin();
  } else if (act === 'hire') {
    const cost = bizHireCost(b);
    if (b.cash < cost) return;
    b.cash -= cost; b.staff += 1;
    toastMsg = '🧑‍💼 New cashier hired. The break room is crowded.';
    Sound.coin();
  } else if (act === 'shelf') {
    const cost = bizShelfCost(b);
    if (b.cash < cost) return;
    b.cash -= cost; b.shelves += 1;
    toastMsg = '🪵 New shelf installed. More olives, always more olives.';
    Sound.coin();
  } else if (act === 'ads') {
    if (b.cash < 150) return;
    b.cash -= 150; b.adBoost = Math.max(b.adBoost, 0) + 3; b.rep = clamp(b.rep + 4, 0, 100);
    toastMsg = '📣 Local radio ad booked. "Mi Mercado: surprisingly good olives."';
    Sound.coin();
  } else if (act === 'invest') {
    if (save.money < 100) return;
    save.money -= 100; b.cash += 100;
    toastMsg = '💶 You moved €100 of savings into the shop.';
    Sound.coin();
  } else if (act === 'store') {
    const cost = bizStoreCost(b);
    if (b.cash < cost) return;
    b.cash -= cost; b.stores += 1; b.rep = clamp(b.rep + 2, 0, 100);
    b.log.push({ text: `🏪 Store n.º ${b.stores} opened! The neighbourhood notices.`, cls: 'good' });
    toastMsg = `🏪 Store n.º ${b.stores} is open.`;
    if (b.stores >= 3) unlock('empire');
    Sound.levelup();
  }
  b.log.push({ text: toastMsg, cls: 'good' });
  persist();
  renderBusiness();
  if (toastMsg) toast(toastMsg, 'green');
}

function startFreelanceShift() {
  const b = save.business;
  if (!b || G.bizRunning || b.pendingEvent) return;
  save.day += 1;
  persist();
  G.returnToBusiness = true;
  goBriefing();
}

/* ═════════════ DAY SIMULATION ═════════════ */
function openBusinessDay() {
  const b = save.business;
  if (!b || G.bizRunning || b.pendingEvent) return;
  G.bizRunning = true;
  renderBusiness();
  setTimeout(() => {
    G.bizRunning = false;
    simulateBusinessDay(b);
    renderBusiness();
    updateMenu();
  }, 1000);
}

function simulateBusinessDay(b) {
  const priceEffect = clamp(1 - (b.price - 1) * 1.35, 0.5, 1.35);
  const adBoost = b.adBoost > 0 ? 15 : 0;
  const base = 18 + b.shelves * 8 + b.staff * 6 + b.stores * 16 + b.rep * 0.4 + adBoost;
  const demand = Math.max(6, Math.round(base * priceEffect * rnd(0.9, 1.12)));
  const served = Math.min(Math.max(0, Math.round(b.stock)), demand);
  const lost = Math.max(0, demand - served);
  const revenue = Math.round(served * 6.5 * b.price);
  const costs = Math.round(b.staff * 35 + b.stores * 60);
  const profit = revenue - costs;

  b.stock = Math.max(0, b.stock - served);
  b.cash += profit;
  b.totalRevenue += revenue;
  b.totalDays += 1;
  const previousDay = b.day;
  b.day += 1;

  let repDelta = lost > 0 ? -7 : 2;
  if (b.price <= 0.93) repDelta += 1;
  if (b.price >= 1.16) repDelta -= 1;
  if (b.adBoost > 0) repDelta += 1;
  b.rep = clamp(b.rep + repDelta, 0, 100);
  b.adBoost = Math.max(0, b.adBoost - 1);

  const lines = [];
  lines.push({ text: `🌅 Day ${previousDay} · ${served}/${demand} customers served · ${fmt(revenue)} revenue.`, cls: 'good' });
  if (lost > 0) lines.push({ text: `📦 Stockout! ${lost} customers left empty-handed. Reputation −7.`, cls: 'bad' });
  else lines.push({ text: `😊 Shelves held up. Word of mouth +2 reputation.`, cls: 'good' });
  lines.push({ text: `💸 Staff + rent: ${fmt(costs)} · Stock left: ${Math.round(b.stock)} units.`, cls: '' });
  lines.push({ text: `${profit >= 0 ? '💰 Profit' : '📉 Loss'}: ${fmt(profit)} · Cash: ${fmt(b.cash)}.`, cls: profit >= 0 ? 'good' : 'bad' });

  // random event
  if (!b.pendingEvent) {
    const roll = Math.random();
    if (roll < 0.14) {
      b.pendingEvent = { type: 'inspection' };
      lines.push({ text: '🧑‍⚖️ An inspector is at the door. Handle it in the side panel.', cls: 'bad' });
    } else if (roll < 0.26) {
      const gain = 120;
      b.cash += gain;
      lines.push({ text: `📱 A TikToker filmed your olive counter. +${fmt(gain)} in impulse buys, +4 rep.`, cls: 'good' });
      b.rep = clamp(b.rep + 4, 0, 100);
    } else if (roll < 0.36) {
      b.rep = clamp(b.rep + 6, 0, 100);
      b.adBoost += 2;
      lines.push({ text: '📰 The local paper called you "the friendliest olives in the barrio". +6 rep, buzz for 2 days.', cls: 'good' });
    } else if (roll < 0.47) {
      const cost = 140;
      b.cash -= cost;
      lines.push({ text: `🧊 The drinks fridge died overnight. Repair bill: ${fmt(cost)}.`, cls: 'bad' });
    } else if (roll < 0.58) {
      b.stock += 30;
      lines.push({ text: '🚚 A supplier dropped off 30 surprise units. "Just take them, cariño."', cls: 'good' });
    } else if (roll < 0.68 && b.staff > 1) {
      b.staff -= 1;
      lines.push({ text: '👋 A cashier quit to "find themselves in Portugal". Staff −1.', cls: 'bad' });
    }
  }

  // bank trouble
  if (b.cash < 0 && !b.pendingEvent) {
    b.pendingEvent = { type: 'bank' };
    lines.push({ text: '🏦 The bank wants a word. Check the side panel before opening tomorrow.', cls: 'bad' });
  }

  b.log.push(...lines);
  if (b.log.length > 40) b.log = b.log.slice(-30);

  if (b.stores >= 3) unlock('empire');
  persist();

  const pending = b.pendingEvent;
  if (pending) Sound.alarm(); else if (profit >= 0) Sound.cash(); else Sound.bad();
  toast(`Día ${previousDay}: ${served} customers · ${profit >= 0 ? '+' : ''}${fmt(profit)}`, profit >= 0 ? 'green' : 'red');
}

function handleBizEvent(action) {
  const b = save.business;
  if (!b || !b.pendingEvent) return;

  if (b.pendingEvent.type === 'inspection') {
    if (action === 'inspection-pay') {
      if (b.cash < 120) return;
      b.cash -= 120;
      b.log.push({ text: '🧑‍⚖️ Fine paid. The inspector finds the olives "acceptable".', cls: '' });
      toast('Fine paid. The olives are officially acceptable.', 'green');
    } else if (action === 'inspection-risk') {
      b.rep = clamp(b.rep - 10, 0, 100);
      b.log.push({ text: '🧑‍⚖️ You risked it. A scathing review appears on the neighbourhood group chat. Reputation −10.', cls: 'bad' });
      toast('That went about as well as expected. Rep −10.', 'red');
      Sound.bad();
    }
  } else if (b.pendingEvent.type === 'bank') {
    if (action === 'bank-loan') {
      b.cash += 1000;
      b.rep = clamp(b.rep - 4, 0, 100);
      b.log.push({ text: '🏦 €1,000 loan approved. The bank smiles the way banks do. Reputation −4.', cls: '' });
      toast('€1,000 loan secured. A fresh start.', 'gold');
    } else if (action === 'bank-sell') {
      if (b.shelves <= 1) return;
      b.shelves -= 1;
      b.cash += 200;
      b.log.push({ text: '🪵 You sold a shelf. The shop feels emptier, but the till breathes.', cls: '' });
      toast('Shelf sold for €200.', 'green');
    } else if (action === 'bank-quit') {
      b.pendingEvent = null;
      persist();
      save.branch = 'corporate';
      save.business = null;
      toast('You closed the shutters and called Carmen. "The till is warm," she said.', '');
      save.day += 1;
      persist();
      goBriefing();
      return;
    }
  }

  b.pendingEvent = null;
  persist();
  renderBusiness();
}

/* ═════════════ ENDING CHECK / WIRING ═════════════ */
function bizReady() {
  const b = save.business;
  return b && b.stores >= BIZ_GOAL.stores && b.rep >= BIZ_GOAL.rep && b.cash >= BIZ_GOAL.cash;
}

function wireBusiness() {
  const actions = $('#biz-actions');
  if (actions) actions.addEventListener('click', (ev) => {
    const btn = ev.target.closest('.biz-action');
    if (!btn) return;
    Sound.ui();
    bizAction(btn.dataset.act);
  });

  $('#btn-open-store').addEventListener('click', () => { Sound.ui(); openBusinessDay(); });
  $('#btn-work-shift').addEventListener('click', () => { Sound.ui(); startFreelanceShift(); });
  $('#btn-biz-menu').addEventListener('click', goMenu);
  $('#btn-biz-ending').addEventListener('click', () => {
    if (!bizReady()) return;
    Sound.levelup();
    showEnding('founder');
  });

  const price = $('#biz-price');
  price.addEventListener('input', () => {
    const b = save.business;
    if (!b) return;
    b.price = Number(price.value);
    const label = b.price <= 0.94 ? 'bargain basement' : b.price <= 1.04 ? 'normal' : b.price <= 1.14 ? 'a bit premium' : 'tourist prices';
    $('#biz-price-label').textContent = `${label} (×${b.price.toFixed(2)})`;
    persist();
  });

  $('#biz-event').addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-eact]');
    if (!btn) return;
    Sound.ui();
    handleBizEvent(btn.dataset.eact);
  });
}

wireBusiness();
