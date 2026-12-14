/* ═══════════════════════════════════════════════════════════════
   UI — menu, briefing, result, upgrades, story, endings
   ═══════════════════════════════════════════════════════════════ */
'use strict';

/* ═════════════ MENU ═════════════ */
function goMenu() {
  G.shift = null;
  G.payment = null;
  G.paused = false;
  G.hoverItem = null;
  closeModal();
  $('#payment').classList.add('hidden');
  showScreen('menu');
  updateMenu();
}

function updateMenu() {
  const started = save.started;
  const play = $('#btn-play');
  const sub = $('#btn-play-sub');
  if (!started) {
    $('.btn-label', play).textContent = 'START SHIFT';
    sub.textContent = 'New career · Día 1';
  } else if (save.branch === 'own' && save.business) {
    $('.btn-label', play).textContent = 'CONTINUE';
    sub.textContent = `Mi Mercado · Día ${save.business.day} · ${fmt0(save.business.cash)} cash`;
  } else {
    $('.btn-label', play).textContent = 'CONTINUE';
    sub.textContent = `Día ${save.day} · ${rankInfo().name}`;
  }
  $('#menu-stats').textContent =
    `Shifts: ${save.stats.shifts} · Best combo: ${save.stats.bestCombo || 0} · Badges: ${save.achievements.length}/${ACHIEVEMENTS.length}`;
  const soundBtn = $('#btn-sound');
  if (soundBtn) soundBtn.textContent = save.sound ? '🔊' : '🔇';
}

function beginNewGame() {
  save = defaultSave();
  save.started = true;
  persist();
  G.returnToBusiness = false;
  G.pendingStory = null;
  goBriefing();
}

function continueGame() {
  if (!save.started) { beginNewGame(); return; }
  if (save.branch === 'own' && save.business) { showBusiness(); return; }
  goBriefing();
}

function confirmNewGame() {
  if (!save.started) { beginNewGame(); return; }
  openModal(`
    <h2>Start over?</h2>
    <p>This erases your current career — rank, savings, upgrades and business. Badges are also reset. No hard feelings.</p>
    <div class="modal-actions">
      <button class="btn ghost" id="ng-cancel">Keep my career</button>
      <button class="btn" id="ng-go" style="background:#fff0ed;border:1px solid #f0c9c1">Start a new career</button>
    </div>
  `, () => {
    $('#ng-cancel').addEventListener('click', closeModal);
    $('#ng-go').addEventListener('click', () => { closeModal(); beginNewGame(); });
  });
}

function openHelp() {
  openModal(`
    <h2>How to play</h2>
    <p>You are the cashier at checkout n.º 3. Customers put their shopping on the belt, it keeps moving, and your job is to scan everything before it falls off the end.</p>
    <h3>🛒 The till</h3>
    <ul>
      <li><b>Click a product</b> to scan it. Products reach the <b>green PERFECT ZONE</b> near the scanner.</li>
      <li>Scanning inside the zone builds a <b>combo</b>, fills your <b>Focus</b> meter and earns bigger tips.</li>
      <li>If a product falls off the belt, the customer loses patience and your satisfaction drops.</li>
      <li>When everything is scanned, take payment: <b>tap the card</b> at the right moment, or <b>count the exact change</b>.</li>
      <li>Keep the queue happy. If patience runs out, people walk out — and Carmen sees everything.</li>
    </ul>
    <h3>💶 Payment</h3>
    <ul>
      <li><b>Card:</b> stop the moving marker inside the green window. Fewer attempts = bigger tip.</li>
      <li><b>Cash:</b> click coins and bills until the amount matches the change due exactly.</li>
    </ul>
    <h3>📈 Career</h3>
    <ul>
      <li>Tips + salary buy permanent upgrades between shifts.</li>
      <li>XP unlocks ranks: Trainee → Cashier → Senior → Shift Lead → Assistant Manager → Store Manager → Regional Director.</li>
      <li>At Shift Lead, a career fork opens: climb the Mercadona ladder, or leave to open <b>Mi Mercado</b> — a tiny shop tycoon of your own.</li>
      <li>Own business: buy stock, shelves, staff and ads, set prices, survive inspections, and grow to three stores.</li>
    </ul>
    <p><span class="kbd">Space</span> activates Focus (Senior+). <span class="kbd">Esc</span> pauses. <span class="kbd">M</span> mutes.</p>
    <div class="modal-actions"><button class="btn" id="help-close">Got it</button></div>
  `, () => $('#help-close').addEventListener('click', closeModal));
}

function openBadges() {
  const cards = ACHIEVEMENTS.map((a) => `
    <div class="badge-card ${save.achievements.includes(a.id) ? 'on' : ''}">
      <span class="badge-icon">${a.icon}</span>
      <div><strong>${a.name}</strong><small>${a.desc}</small></div>
    </div>
  `).join('');
  openModal(`
    <h2>Badges <span style="font-size:14px;color:#6d7a72">${save.achievements.length}/${ACHIEVEMENTS.length}</span></h2>
    <div class="badges-grid">${cards}</div>
    <div class="modal-actions"><button class="btn" id="badges-close">Close</button></div>
  `, () => $('#badges-close').addEventListener('click', closeModal));
}

/* ═════════════ BRIEFING ═════════════ */
const MANAGER_NOTES = [
  '¡Bienvenido/a al equipo! Today is about rhythm: scan, charge, smile. The belt waits for nobody.',
  'The scanner is a little moody before 10:00. Give it a firm click and it behaves.',
  'I looked at yesterday\'s numbers. Keep this up and people will start saying your name in the regional meeting.',
  'A piece of advice: the perfect zone is where the magic happens. The barcode doesn\'t care, but your tips do.',
  'That mystery shopper rumour? I am not confirming anything. Just be nice and count the change properly.',
  'If the queue gets loud, breathe. You are one person, not a checkout robot. (You are slightly a checkout robot.)',
  'Store Manager asked who is fastest on the till. I said nothing. My face said everything.',
  'We are trialling "smile as a service". You are the pilot programme, cariño.',
];
const OWNER_NOTES = [
  'You are covering your own till today. Every cent goes back into Mi Mercado — and the coffee is free.',
  'Being the boss means you also unjam your own scanner. Enjoy the glamour.',
  'Stock levels are fine. Your back is not. Scan carefully.',
  'One good shift can pay for the next ad campaign. No pressure, founder.',
];

function goBriefing() {
  if (!save.started) { beginNewGame(); return; }
  if (save.branch === 'own' && !G.returnToBusiness && save.business) { showBusiness(); return; }
  G.shift = null;
  G.payment = null;
  G.paused = false;
  showScreen('briefing');
  ensureScenery();

  const rank = rankInfo();
  const target = Math.min(9, 4 + Math.ceil(save.day / 2));
  const freelance = save.branch === 'own' && G.returnToBusiness;
  $('#briefing-eyebrow').textContent = freelance ? 'MI MERCADO · YOUR OWN TILL' : 'MERCADONA · CHECKOUT N.º 3';
  $('#briefing-title').textContent = `Día ${save.day}`;
  $('#briefing-money').textContent = fmt(save.money);
  $('#briefing-job').textContent = freelance ? 'Founder (covering the till)' : rank.name;

  const facts = [
    `⏱️ Shift: <b>${Math.round(SHIFT_SECONDS / 60)} min</b>`,
    `🎯 Goal: <b>serve ${target}</b>`,
    `💰 Pay: <b>${fmt(rank.salary)}</b> + tips`,
    `📈 XP: <b>${save.xp}</b> total`,
  ];
  $('#briefing-facts').innerHTML = facts.map((f) => `<span class="fact-chip">${f}</span>`).join('');

  const note = freelance
    ? pick(OWNER_NOTES)
    : MANAGER_NOTES[(save.day - 1) % MANAGER_NOTES.length];
  $('#briefing-note-name').textContent = freelance ? 'You' : 'Carmen';
  $('#briefing-note-role').textContent = freelance ? 'Founder of Mi Mercado' : 'Store manager';
  $('#briefing-note').textContent = note;

  const goalChips = [
    `<span class="goal-chip"><span class="dot"></span>Serve ${target} customers</span>`,
    `<span class="goal-chip"><span class="dot"></span>Keep satisfaction above 60</span>`,
    `<span class="goal-chip warn"><span class="dot"></span>No walkouts for the 3rd star</span>`,
  ];
  if (save.day >= 3) goalChips.push(`<span class="goal-chip warn"><span class="dot"></span>Mystery shopper rumoured…</span>`);
  $('#briefing-goals').innerHTML = goalChips.join('');

  $('#btn-start-shift').textContent = freelance ? 'OPEN THE TILL →' : 'CLOCK IN →';
}

/* ═════════════ RESULT ═════════════ */
function showResult(r) {
  showScreen('result');
  const met = r.met;
  const title =
    r.reason === 'quit' ? `Día ${r.day} — cut short` :
    r.reason === 'satisfaction' ? `Día ${r.day} — Carmen pulled you off the till` :
    `Día ${r.day} — ${met ? 'shift complete!' : 'we survived'}`;
  $('#result-title').textContent = title;
  $('#result-stars').innerHTML = [0, 1, 2].map((i) => `<span class="${i < r.stars ? 'on' : ''}">★</span>`).join('');

  const perfectPct = r.scans ? Math.round((r.perfects / r.scans) * 100) : 0;
  const stats = [
    { label: 'CUSTOMERS', value: `${r.served}<span style="font-size:12px;color:#8a968e"> / ${r.target}</span>`, sub: `${fmt(r.sales)} in sales` },
    { label: 'PERFECT SCANS', value: `${perfectPct}%`, sub: `${r.perfects} perfect · ${r.misses} missed` },
    { label: 'WALKOUTS', value: `${r.abandons}`, sub: r.abandons === 0 ? 'flawless queue' : 'patience is a virtue' },
    { label: 'TIPS', value: fmt(r.tips), sub: r.mysteryPass ? '🕵️ mystery bonus +€60' : 'service quality', gold: true },
    { label: 'PAYCHECK', value: fmt(r.salary + r.bonus), sub: `salary ${fmt(r.salary)} + bonus ${fmt(r.bonus)}` },
    { label: 'XP EARNED', value: `+${r.xp}`, sub: `${save.xp} total` },
  ];
  $('#result-stats').innerHTML = stats.map((s) => `
    <div class="stat-card ${s.gold ? 'gold' : ''}">
      <small>${s.label}</small>
      <strong>${s.value}</strong>
      <span class="sub">${s.sub}</span>
    </div>
  `).join('');

  const ri = rankIndex();
  const cur = RANKS[ri];
  const next = RANKS[ri + 1];
  const pct = next ? clamp(((save.xp - cur.xp) / (next.xp - cur.xp)) * 100, 0, 100) : 100;
  const promo = r.promoted ? `<span class="promo-banner">🎉 PROMOTED: ${r.promoted.name}</span>` : '';
  $('#result-rank').innerHTML = `
    <div class="rank-name">${cur.icon} ${cur.name}<small>RANK ${ri + 1} · ${next ? 'NEXT: ' + next.name : 'MAX RANK'}</small></div>
    <div class="rank-track"><span style="width:${pct}%"></span></div>
    <div class="rank-xp">${next ? `${save.xp} / ${next.xp} XP` : `${save.xp} XP`}</div>
    ${promo}
  `;
  if (r.promoted) {
    toast(`🎉 Promoted to <b>${r.promoted.name}</b> — ${r.promoted.perk}`, 'gold');
    Sound.levelup();
  }

  renderUpgrades();
  $('#shop-money').textContent = fmt(save.money);

  const nextBtn = $('#btn-next-day');
  nextBtn.textContent = G.pendingStory ? 'READ MESSAGE →' : (G.returnToBusiness ? 'BACK TO THE SHOP →' : 'NEXT DAY →');
  if (r.mysteryPass) toast('🕵️ Mystery shopper approved! +€60 bonus', 'gold');
}

function renderUpgrades() {
  const grid = $('#upgrade-list');
  if (!grid) return;
  grid.innerHTML = UPGRADES.map((u) => {
    const lvl = upLvl(u.id);
    const maxed = lvl >= u.max;
    const cost = maxed ? 0 : u.costs[lvl];
    const pips = Array.from({ length: u.max }, (_, i) => `<span class="pip ${i < lvl ? 'on' : ''}"></span>`).join('');
    const afford = save.money >= cost;
    const btnLabel = maxed ? 'MAXED ✓' : `Buy · ${fmt(cost)}`;
    return `
      <div class="upgrade-card ${maxed ? 'maxed' : ''}">
        <div class="upgrade-top"><span class="upgrade-icon">${u.icon}</span><span class="pips">${pips}</span></div>
        <h4>${u.name}</h4>
        <p>${u.desc}</p>
        <button class="buy-btn ${maxed ? 'done' : ''}" data-up="${u.id}" ${maxed || !afford ? 'disabled' : ''}>${btnLabel}</button>
      </div>
    `;
  }).join('');
  $$('#upgrade-list .buy-btn').forEach((btn) => {
    btn.addEventListener('click', () => buyUpgrade(btn.dataset.up));
  });
  $('#shop-money').textContent = fmt(save.money);
}

function buyUpgrade(id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return;
  const lvl = upLvl(id);
  if (lvl >= u.max) return;
  const cost = u.costs[lvl];
  if (save.money < cost) return;
  save.money = Math.round((save.money - cost) * 100) / 100;
  save.upgrades[id] = lvl + 1;
  persist();
  Sound.coin();
  toast(`${u.icon} ${u.name} upgraded to level ${lvl + 1}.`, 'green');
  renderUpgrades();
  updateMenu();
}

function handleNext() {
  G.pendingStory = null;
  if (G.returnToBusiness && save.business) {
    G.returnToBusiness = false;
    showBusiness();
    return;
  }
  save.day += 1;
  persist();
  if (save.branch === 'own' && save.business) {
    showBusiness();
    return;
  }
  goBriefing();
}

/* ═════════════ CAREER STORY ═════════════ */
function pickPendingStory() {
  const ri = rankIndex();
  if (!save.flags.seniorStory && ri >= 2) return 'senior';
  if (!save.flags.branchStory && !save.branch && ri >= 3) {
    if (!save.flags.branchOfferDay || (save.day - save.flags.branchOfferDay) >= 2) return 'branch';
  }
  if (save.branch === 'corporate' && ri >= 6 && !save.flags.ceoStory) return 'ceo';
  return null;
}

function showStory(key) {
  showScreen('story');
  const letter = $('#story-letter');
  const choices = $('#story-choices');
  choices.innerHTML = '';
  Sound.ui();

  const choose = (icon, title, sub, cls, fn) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn ' + (cls || '');
    btn.innerHTML = `<span class="choice-icon">${icon}</span><span class="choice-txt"><strong>${title}</strong><small>${sub}</small></span>`;
    btn.addEventListener('click', () => { Sound.ui(); fn(); });
    choices.appendChild(btn);
  };

  if (key === 'senior') {
    letter.innerHTML = `
      <span class="tag">INTERNAL MESSAGE · CARMEN</span>
      <div class="from">FROM: CARMEN DELGADO · STORE MANAGER</div>
      <h3>You're on my radar 👀</h3>
      <p>Three months ago you could barely find the barcode. Now you're hitting the perfect zone like it owes you money. I see it, the queue sees it, and Regional will see it if I have anything to say about it.</p>
      <p>So: what do you want to do with it? Mercadona has a management track. It's comfortable, it's stable, and the coffee in the regional office is surprisingly good.</p>
      <p>Or you can do what half the best cashiers do and take a night course in business. No guarantees. Better stories.</p>
      <p class="sign">— Carmen</p>
    `;
    choose('📈', 'Sign up for the management track', 'The corporate ladder has handrails. +60 XP.', 'primary', () => {
      save.flags.seniorStory = true;
      save.alignment += 2;
      save.xp += 60;
      persist();
      toast('Carmen will mentor you. The handrails are nice.', 'green');
      G.pendingStory = null;
      handleNext();
    });
    choose('🌙', 'Take the night course in business', 'You sell some old stuff to afford the tuition. +€80, entrepreneur alignment.', '', () => {
      save.flags.seniorStory = true;
      save.alignment -= 2;
      save.money += 80;
      persist();
      toast('You enrolled in "Small Business 101". €80 from your old console.', 'gold');
      G.pendingStory = null;
      handleNext();
    });
    return;
  }

  if (key === 'branch') {
    letter.innerHTML = `
      <span class="tag">TWO ENVELOPES · CARMEN'S OFFICE</span>
      <div class="from">FROM: CARMEN DELGADO · STORE MANAGER</div>
      <h3>The fork in the aisle</h3>
      <p>Carmen slides two envelopes across the desk. "I'm not supposed to do this," she says, "but you've earned a proper choice."</p>
      <p><b>Envelope one:</b> Assistant Manager. A real office, a badge that opens the staff room without knocking, and a salary that stops making your mother worry.</p>
      <p><b>Envelope two:</b> your aunt's empty corner shop on Calle Mayor. Tiny, dusty, and the rent is almost free. You've been sketching floor plans on receipt paper for weeks. She's noticed.</p>
      <p>"Or you can stay on the till," Carmen adds. "The belt isn't going anywhere. But neither are you."</p>
      <p class="sign">— C.</p>
    `;
    choose('🏪', 'Accept the promotion', 'Assistant Manager at Mercadona. +€150 signing bonus, +60 XP, corporate career continues.', 'primary', () => {
      save.branch = 'corporate';
      save.flags.branchStory = true;
      save.money += 150;
      save.xp += 60;
      persist();
      toast('Welcome to the corporate track. Your badge is in the post.', 'gold');
      G.pendingStory = null;
      handleNext();
    });
    choose('🗝️', 'Open Mi Mercado', 'Take the dusty corner shop. Invest your savings. Build your own thing.', 'danger', () => {
      save.branch = 'own';
      save.flags.branchStory = true;
      persist();
      initBusiness();
      showBusiness();
    });
    choose('🕒', 'Stay on the till for now', 'Decide later. The envelopes will keep. Unlocks the offer again after 2 shifts.', '', () => {
      save.flags.branchOfferDay = save.day;
      persist();
      toast('You put both envelopes in your locker. For now.', '');
      G.pendingStory = null;
      handleNext();
    });
    return;
  }

  if (key === 'ceo') {
    letter.innerHTML = `
      <span class="tag">CONFIDENTIAL · DIRECCIÓN GENERAL</span>
      <div class="from">FROM: MERCADONA · EXECUTIVE SEARCH</div>
      <h3>About the corner office…</h3>
      <p>You came in for a cashier job. You learned the scanner, the customers, the small human weather of a queue. Then you learned the store. Then the region.</p>
      <p>The board has been watching. They would like you to run Mercadona: every aisle, every till, every mystery shopper in the country. The coffee is good. The chair is ergonomic.</p>
      <p>Carmen sends a message separately: "Take it. Or don't. But whatever you do, don't let them put you in a windowless office."</p>
      <p class="sign">— The Board</p>
    `;
    choose('👑', 'Accept the CEO position', 'Every checkout in Spain reports to you. This is the corporate ending.', 'primary', () => {
      save.flags.ceoStory = true;
      save.branch = 'corporate';
      persist();
      showEnding('ceo');
    });
    choose('🏪', 'Decline and stay close to the shop floor', 'You like the register too much. +€400 bonus, keep playing Endless Retail Legend mode.', '', () => {
      save.flags.ceoStory = true;
      save.money += 400;
      persist();
      toast('The board is baffled. Carmen is delighted.', 'gold');
      G.pendingStory = null;
      handleNext();
    });
    return;
  }

  handleNext();
}

/* ═════════════ ENDINGS ═════════════ */
function showEnding(type) {
  showScreen('ending');
  save.flags.ending = type;
  persist();
  unlock(type === 'ceo' ? 'ceo' : 'founder');
  Sound.levelup();

  const biz = save.business;
  const endings = {
    ceo: {
      eyebrow: 'THE CORPORATE ENDING',
      title: 'CEO of Mercadona.',
      text: 'You walked in as a trainee with a name badge held on by hope. You leave as the person the board calls when the numbers go sideways. The stores are yours now — all of them. Somewhere, a new cashier is learning the perfect zone. You make sure the training budget covers ergonomic mats.',
    },
    founder: {
      eyebrow: 'THE ENTREPRENEUR ENDING',
      title: 'Founder of Mi Mercado.',
      text: 'Three stores, a waiting list for the olive counter, and a queue that wraps around Calle Mayor on Saturdays. Carmen comes by on her day off and pretends she is just buying bread. The receipt paper still smells like the little corner shop where it all started. You never did learn to delegate the change-counting.',
    },
  };
  const e = endings[type] || endings.founder;
  $('#ending-eyebrow').textContent = e.eyebrow;
  $('#ending-title').textContent = e.title;
  $('#ending-text').textContent = e.text;

  const stats = [
    ['SHIFTS WORKED', String(save.stats.shifts)],
    ['CUSTOMERS SERVED', String(save.stats.served)],
    ['PERFECT SCANS', String(save.stats.perfects)],
    ['BEST COMBO', '×' + (save.stats.bestCombo || 0)],
  ];
  if (type === 'founder' && biz) stats.push(['STORES', String(biz.stores)]);
  stats.push(['BADGES', `${save.achievements.length}/${ACHIEVEMENTS.length}`]);
  $('#ending-stats').innerHTML = stats.map(([k, v]) => `<div class="stat-card"><small>${k}</small><strong>${v}</strong></div>`).join('');

  $('#btn-ending-continue').classList.toggle('hidden', type !== 'ceo');
  $('#btn-ending-continue').textContent = 'Keep playing';
  $('#btn-ending-again').textContent = 'New game +';
}

/* ═════════════ WIRING ═════════════ */
function wireUI() {
  loadSave();
  Sound.enabled = save.sound;
  updateMenu();

  $('#btn-play').addEventListener('click', () => {
    Sound.init();
    if (!save.started) beginNewGame(); else continueGame();
  });
  $('#btn-new').addEventListener('click', () => { Sound.ui(); confirmNewGame(); });
  $('#btn-help').addEventListener('click', openHelp);
  $('#btn-ach').addEventListener('click', openBadges);
  $('#btn-sound').addEventListener('click', () => { setSoundEnabled(!save.sound); updateMenu(); });
  $('#hud-focus').addEventListener('click', () => activateFocus());

  $('#btn-brief-menu').addEventListener('click', goMenu);
  $('#btn-start-shift').addEventListener('click', () => { Sound.ui(); startShift(); });

  $('#btn-result-menu').addEventListener('click', goMenu);
  $('#btn-next-day').addEventListener('click', () => {
    Sound.ui();
    if (G.pendingStory) {
      const key = G.pendingStory;
      G.pendingStory = null;
      showStory(key);
    } else {
      handleNext();
    }
  });

  $('#btn-ending-menu').addEventListener('click', goMenu);
  $('#btn-ending-continue').addEventListener('click', () => {
    if (save.flags.ending === 'ceo') {
      save.day += 1;
      save.flags.ceoStory = true;
      persist();
      goBriefing();
    } else if (save.business) {
      showBusiness();
    } else {
      goMenu();
    }
  });
  $('#btn-ending-again').addEventListener('click', () => {
    const badges = save.achievements.slice();
    save = defaultSave();
    save.started = true;
    save.money = 150;
    save.achievements = badges;
    persist();
    G.returnToBusiness = false;
    goBriefing();
  });

  // first screen
  if (save.started) {
    goMenu();
  } else {
    goMenu();
  }
  ensureScenery();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireUI);
else wireUI();
