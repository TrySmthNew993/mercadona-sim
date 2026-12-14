(() => {
  "use strict";

  /* =========================================================
     Helpers
     ========================================================= */

  const $ = (id) => document.getElementById(id);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  const money = (value) => `€${(Number(value) || 0).toFixed(2)}`;
  const moneyShort = (value) => {
    const n = Number(value) || 0;
    return Math.abs(n) >= 1000 ? `€${(n / 1000).toFixed(1)}k` : `€${Math.round(n)}`;
  };
  const pct = (value) => `${Math.round(clamp(value, 0, 1) * 100)}%`;
  const escapeHTML = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));
  const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function weightedPick(items) {
    const filtered = items.filter((item) => item.weight > 0);
    const total = filtered.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * total;
    for (const item of filtered) {
      roll -= item.weight;
      if (roll <= 0) return item;
    }
    return filtered[filtered.length - 1];
  }

  function starString(rating) {
    const full = Math.round(clamp(Number(rating) || 0, 0, 5));
    return "★".repeat(full) + "☆".repeat(5 - full);
  }

  function rankIndexForXp(xp) {
    let index = 0;
    RANKS.forEach((rank, i) => {
      if (xp >= rank.xp) index = i;
    });
    return index;
  }

  function shopLevelInfo(revenue) {
    const levels = [
      { min: 0, label: "SHOP LV. 1", name: "Puesto de barrio" },
      { min: 280, label: "SHOP LV. 2", name: "Colmado con encanto" },
      { min: 720, label: "SHOP LV. 3", name: "Mini-market del barrio" },
      { min: 1500, label: "SHOP LV. 4", name: "Referente del barrio" },
      { min: 3000, label: "SHOP LV. 5", name: "Pequeño imperio" }
    ];
    let info = levels[0];
    let next = levels[1];
    for (let i = 0; i < levels.length; i += 1) {
      if (revenue >= levels[i].min) {
        info = levels[i];
        next = levels[i + 1] || null;
      }
    }
    const floor = info.min;
    const ceiling = next ? next.min : info.min + 1;
    const progress = next ? clamp((revenue - floor) / (ceiling - floor), 0, 1) : 1;
    return { ...info, next, progress };
  }

  function dayOffer() {
    const index = (state.day * 7 + state.shiftsCompleted * 3 + (state.path === "owner" ? 4 : 0)) % PRODUCTS.length;
    return PRODUCTS[index];
  }

  function expectedCustomerCount() {
    let total = clamp(3 + Math.floor((state.day + 1) / 2), 4, 7);
    if (state.path === "owner") total += 1;
    if (state.path === "owner" && state.owner.upgrades.includes("neon")) total += 1;
    return total;
  }

  function weekdayLabel() {
    return WEEKDAYS[(Math.max(0, state.shiftsCompleted)) % WEEKDAYS.length];
  }

  function currentRank() {
    return RANKS[rankIndexForXp(state.xp)];
  }

  function managerAverage() {
    if (!state.manager.shifts) return state.reputation;
    return state.manager.ratingSum / state.manager.shifts;
  }

  function ownerAverage() {
    if (!state.owner.shifts) return state.reputation;
    return state.owner.ratingSum / state.owner.shifts;
  }

  function ownerProfitGoalPct() {
    return clamp(state.owner.lifetimeProfit / OWNER_GOAL_PROFIT, 0, 1);
  }

  function managerGoalReady() {
    return state.manager.shifts >= MANAGER_GOAL_SHIFTS && managerAverage() >= MANAGER_GOAL_RATING;
  }

  function ownerGoalReady() {
    return (
      state.owner.shifts >= OWNER_GOAL_SHIFTS &&
      state.owner.lifetimeProfit >= OWNER_GOAL_PROFIT &&
      ownerAverage() >= MANAGER_GOAL_RATING
    );
  }

  function branchAvailable() {
    return !state.path && state.shiftsCompleted >= 4;
  }

  /* =========================================================
     State & persistence
     ========================================================= */

  function freshState() {
    return {
      version: GAME_VERSION,
      started: false,
      playerName: "Alex",
      day: 1,
      shiftsCompleted: 0,
      xp: 0,
      money: STARTING_MONEY,
      reputation: 4.1,
      totalSales: 0,
      totalEarned: 0,
      totalTips: 0,
      totalCustomers: 0,
      bestCombo: 0,
      upgrades: [],
      path: null,
      branchPrompted: false,
      seenTutorial: false,
      sound: true,
      lastShift: null,
      manager: {
        shifts: 0,
        ratingSum: 0,
        endingSeen: false,
        goalComplete: false,
        startedDay: null
      },
      owner: {
        name: "La Esquina",
        markup: 1.08,
        shifts: 0,
        ratingSum: 0,
        lifetimeRevenue: 0,
        lifetimeProfit: 0,
        helper: false,
        upgrades: [],
        endingSeen: false,
        goalComplete: false,
        startedDay: null
      },
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  function normaliseState(raw) {
    const base = freshState();
    const loaded = raw && typeof raw === "object" ? raw : {};
    const merged = {
      ...base,
      ...loaded,
      manager: { ...base.manager, ...(loaded.manager || {}) },
      owner: { ...base.owner, ...(loaded.owner || {}) }
    };

    merged.version = GAME_VERSION;
    merged.started = Boolean(merged.started);
    merged.playerName = String(merged.playerName || "Alex").slice(0, 18);
    merged.day = Math.max(1, Number(merged.day) || 1);
    merged.shiftsCompleted = Math.max(0, Number(merged.shiftsCompleted) || 0);
    merged.xp = Math.max(0, Number(merged.xp) || 0);
    merged.money = Math.max(0, Number(merged.money) || 0);
    merged.reputation = clamp(Number(merged.reputation) || 4.1, 1, 5);
    merged.totalSales = Math.max(0, Number(merged.totalSales) || 0);
    merged.totalEarned = Math.max(0, Number(merged.totalEarned) || 0);
    merged.totalTips = Math.max(0, Number(merged.totalTips) || 0);
    merged.totalCustomers = Math.max(0, Number(merged.totalCustomers) || 0);
    merged.bestCombo = Math.max(0, Number(merged.bestCombo) || 0);
    merged.upgrades = Array.isArray(merged.upgrades) ? [...new Set(merged.upgrades)] : [];
    merged.path = merged.path === "manager" || merged.path === "owner" ? merged.path : null;
    merged.seenTutorial = Boolean(merged.seenTutorial);
    merged.branchPrompted = Boolean(merged.branchPrompted);
    merged.sound = merged.sound !== false;
    merged.manager.shifts = Math.max(0, Number(merged.manager.shifts) || 0);
    merged.manager.ratingSum = Math.max(0, Number(merged.manager.ratingSum) || 0);
    merged.manager.endingSeen = Boolean(merged.manager.endingSeen);
    merged.manager.goalComplete = Boolean(merged.manager.goalComplete);
    merged.owner.name = String(merged.owner.name || "La Esquina").slice(0, 24);
    merged.owner.markup = clamp(Number(merged.owner.markup) || 1.08, 1, 1.25);
    merged.owner.shifts = Math.max(0, Number(merged.owner.shifts) || 0);
    merged.owner.ratingSum = Math.max(0, Number(merged.owner.ratingSum) || 0);
    merged.owner.lifetimeRevenue = Math.max(0, Number(merged.owner.lifetimeRevenue) || 0);
    merged.owner.lifetimeProfit = Number(merged.owner.lifetimeProfit) || 0;
    merged.owner.helper = Boolean(merged.owner.helper);
    merged.owner.upgrades = Array.isArray(merged.owner.upgrades) ? [...new Set(merged.owner.upgrades)] : [];
    merged.owner.endingSeen = Boolean(merged.owner.endingSeen);
    merged.owner.goalComplete = Boolean(merged.owner.goalComplete);

    return merged;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return normaliseState(JSON.parse(raw));
    } catch (error) {
      console.warn("Could not load save:", error);
      return null;
    }
  }

  let state = loadState() || freshState();
  let saveWarningShown = false;

  function saveState() {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.warn("Could not save progress:", error);
      if (!saveWarningShown) {
        saveWarningShown = true;
        showToast("Progress couldn't be saved in this browser.", { icon: "⚠️", type: "error" });
      }
      return false;
    }
  }

  function wipeSave() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (error) {
      console.warn("Could not remove save:", error);
    }
    state = freshState();
  }

  /* =========================================================
     Sound design — tiny synthesised beeps
     ========================================================= */

  class SoundEngine {
    constructor() {
      this.context = null;
      this.enabled = true;
      this.lastHover = 0;
    }

    ensure() {
      if (!this.enabled) return null;
      try {
        if (!this.context) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return null;
          this.context = new AudioCtx();
        }
        if (this.context.state === "suspended") this.context.resume();
        return this.context;
      } catch (error) {
        return null;
      }
    }

    tone(frequency, duration = 0.08, type = "sine", volume = 0.03, delay = 0, slideTo = null) {
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.03);
    }

    click() {
      this.tone(280, 0.035, "triangle", 0.018);
    }

    scan(combo = 1) {
      const base = 580 + Math.min(combo, 10) * 42;
      this.tone(base, 0.055, "square", 0.022);
      this.tone(base * 1.5, 0.035, "sine", 0.01, 0.02);
    }

    combo() {
      this.tone(880, 0.045, "sine", 0.012);
    }

    error() {
      this.tone(150, 0.16, "sawtooth", 0.025, 0, 105);
      this.tone(112, 0.19, "square", 0.012, 0.06, 80);
    }

    cash() {
      this.tone(340, 0.05, "triangle", 0.025);
      this.tone(720, 0.07, "square", 0.02, 0.06);
      this.tone(1040, 0.1, "sine", 0.018, 0.11);
    }

    success() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        this.tone(freq, 0.13, "sine", 0.022, i * 0.065);
      });
    }

    levelUp() {
      [392, 523, 659, 784, 1047].forEach((freq, i) => {
        this.tone(freq, 0.2, "triangle", 0.024, i * 0.085);
      });
    }

    pen() {
      this.tone(210, 0.06, "triangle", 0.014);
      this.tone(300, 0.09, "triangle", 0.012, 0.05);
    }
  }

  const sfx = new SoundEngine();
  sfx.enabled = state.sound;

  /* =========================================================
     Toasts
     ========================================================= */

  function showToast(message, { icon = "✦", type = "", duration = 2600 } = {}) {
    const root = $("toastRoot");
    if (!root) return;
    const toast = document.createElement("div");
    toast.className = `toast ${type}`.trim();
    toast.innerHTML = `<span class="toast-icon">${escapeHTML(icon)}</span><span>${escapeHTML(message)}</span>`;
    root.appendChild(toast);
    while (root.children.length > 3) root.firstElementChild.remove();
    window.setTimeout(() => {
      toast.classList.add("is-leaving");
      window.setTimeout(() => toast.remove(), 220);
    }, duration);
  }

  /* =========================================================
     Modal system
     ========================================================= */

  let currentModal = null;

  function openModal({
    eyebrow = "",
    title = "",
    lede = "",
    body = "",
    className = "",
    dismissible = true,
    actions = [],
    onMount = null,
    onClose = null
  } = {}) {
    const root = $("modalRoot");
    if (!root) return null;

    const actionButtons = actions
      .map((action, index) => {
        const variantClass = {
          primary: "btn-dark",
          dark: "btn-dark",
          cream: "btn-cream",
          ghost: "btn-outline-dark",
          red: "btn-red"
        }[action.variant || "primary"] || "btn-dark";
        return `<button class="btn ${variantClass}${action.compact ? " compact" : ""}" data-modal-action="${index}" type="button" ${action.disabled ? "disabled" : ""}>${action.label}</button>`;
      })
      .join("");

    root.innerHTML = `
      <div class="modal ${className}" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
        ${dismissible ? '<button class="modal-close" data-modal-close type="button" aria-label="Close">×</button>' : ""}
        ${eyebrow ? `<p class="modal-eyebrow">${eyebrow}</p>` : ""}
        ${title ? `<h2 class="modal-title" id="modalTitle">${title}</h2>` : ""}
        ${lede ? `<p class="modal-lede">${lede}</p>` : ""}
        <div class="modal-body">${body}</div>
        ${actionButtons ? `<div class="modal-actions">${actionButtons}</div>` : ""}
      </div>
    `;

    currentModal = { dismissible, onClose };
    root.classList.add("is-open");
    root.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    const closeBtn = root.querySelector("[data-modal-close]");
    if (closeBtn) closeBtn.addEventListener("click", () => closeModal());

    actions.forEach((action, index) => {
      const button = root.querySelector(`[data-modal-action="${index}"]`);
      if (!button) return;
      button.addEventListener("click", () => {
        if (action.sound !== false) sfx.click();
        const result = action.onClick ? action.onClick(root) : undefined;
        if (result === false) return;
        if (action.close === false) return;
        closeModal();
      });
    });

    if (onMount) onMount(root);

    window.setTimeout(() => {
      if (!currentModal) return;
      const focusTarget = root.querySelector(".modal-actions .btn:not(:disabled), input, .path-option:not(:disabled)");
      if (focusTarget) focusTarget.focus({ preventScroll: true });
    }, 80);

    return root;
  }

  function closeModal() {
    const root = $("modalRoot");
    if (!root || !currentModal) return;
    const callback = currentModal.onClose;
    currentModal = null;
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    window.setTimeout(() => {
      if (!currentModal) root.innerHTML = "";
    }, 230);
    if (callback) callback();
  }

  function modalIsOpen() {
    const root = $("modalRoot");
    return Boolean(root && root.classList.contains("is-open"));
  }

  function showConfirm({ title, text, confirmLabel = "Yes", cancelLabel = "Cancel", danger = false, onConfirm }) {
    openModal({
      eyebrow: "JUST CHECKING",
      title,
      body: `<p class="modal-lede" style="margin-top:0">${text}</p>`,
      className: "narrow",
      actions: [
        { label: cancelLabel, variant: "ghost" },
        {
          label: confirmLabel,
          variant: danger ? "red" : "primary",
          onClick: () => {
            if (onConfirm) onConfirm();
          }
        }
      ]
    });
  }

  /* =========================================================
     Screens, header, title
     ========================================================= */

  let currentScreen = "title";

  function showScreen(name) {
    currentScreen = name;
    ["title", "hub", "shift"].forEach((screen) => {
      const node = $(`screen-${screen}`);
      if (node) node.classList.toggle("hidden", screen !== name);
    });
    const header = $("appHeader");
    if (header) header.classList.toggle("hidden", name === "title");
    document.body.classList.toggle("in-shift", name === "shift");
    if (name === "title") renderTitle();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function careerHeaderInfo() {
    if (state.path === "owner") {
      const shop = shopLevelInfo(state.owner.lifetimeRevenue);
      return {
        rank: `Dueño · ${state.owner.name}`,
        level: shop.label.replace("SHOP ", ""),
        progress: shop.progress,
        money: state.money
      };
    }
    const rankIndex = rankIndexForXp(state.xp);
    const rank = RANKS[rankIndex];
    const next = RANKS[rankIndex + 1];
    const progress = next ? clamp((state.xp - rank.xp) / (next.xp - rank.xp), 0, 1) : 1;
    let label = `LV. ${rankIndex + 1}`;
    if (state.path === "manager" && managerGoalReady()) label = "STORE MGR.";
    return {
      rank: state.path === "manager" && managerGoalReady() ? "Gerente de Tienda" : rank.name,
      level: label,
      progress,
      money: state.money
    };
  }

  function updateHeader() {
    const info = careerHeaderInfo();
    if ($("headerDay")) $("headerDay").textContent = state.day;
    if ($("headerRank")) $("headerRank").textContent = info.rank;
    if ($("headerLevel")) $("headerLevel").textContent = info.level;
    if ($("headerXpFill")) $("headerXpFill").style.width = `${info.progress * 100}%`;
    if ($("headerMoney")) $("headerMoney").textContent = money(info.money);
    if ($("btnSoundHeader")) {
      $("btnSoundHeader").textContent = state.sound ? "🔊" : "🔇";
      $("btnSoundHeader").setAttribute("aria-label", state.sound ? "Mute sound" : "Enable sound");
    }
  }

  function renderTitle() {
    const hasSave = Boolean(state.started);
    const primaryLabel = $("btnPrimaryLabel");
    const primary = $("btnPrimaryStart");
    const newCareer = $("btnNewCareerTitle");
    const reset = $("btnResetFromTitle");
    if (primaryLabel) primaryLabel.textContent = hasSave ? "Continue career" : "Clock in";
    if (primary) {
      primary.setAttribute("aria-label", hasSave ? "Continue your cashier career" : "Start a new cashier career");
    }
    if (newCareer) newCareer.classList.toggle("hidden", !hasSave);
    if (reset) reset.classList.toggle("hidden", !hasSave);

    if ($("titleShiftStat")) $("titleShiftStat").textContent = hasSave ? state.shiftsCompleted : "0";
    if ($("titleMoneyStat")) $("titleMoneyStat").textContent = hasSave ? moneyShort(state.money) : "€0";
    if ($("titleRankStat")) {
      let label = "Trainee";
      if (hasSave) {
        if (state.path === "owner") label = "Owner";
        else if (state.path === "manager" && managerGoalReady()) label = "Store manager";
        else label = currentRank().short;
      }
      $("titleRankStat").textContent = label;
    }
  }

  function showTitle() {
    if (runtime && runtime.shift && runtime.shift.active) stopShiftRuntime();
    showScreen("title");
    renderTitle();
  }

  function showHub() {
    if (!state.started) return;
    renderHub();
    updateHeader();
    showScreen("hub");
    sfx.enabled = state.sound;
  }

  /* =========================================================
     Hub rendering
     ========================================================= */

  function hubGreeting() {
    const firstName = (state.playerName || "Alex").trim().split(/\s+/)[0] || "Alex";
    const greetings = ["Buenos días", "Buenas tardes", "Buenas noches"];
    return `${greetings[state.shiftsCompleted % greetings.length]}, ${firstName}.`;
  }

  function hubSubline() {
    if (branchAvailable()) return "The queue is calm. Your future is not.";
    if (state.path === "owner") {
      return state.owner.shifts === 0
        ? "The keys are still warm. First day at your own place."
        : "The bell's polished. Your regulars are already outside.";
    }
    if (state.path === "manager") {
      return managerGoalReady()
        ? "Carmen's office door is open. She's holding a name badge."
        : "Paco has the coffee. Head office is watching the numbers.";
    }
    if (state.shiftsCompleted === 0) return "First day. Breathe. The scanner only beeps when you do it right.";
    if (state.day >= 4) return "You know the regulars now. Some of them know your name.";
    return "The doors are open. The belt is waiting.";
  }

  function previewTypes(count) {
    const pool = CUSTOMER_TYPES.filter((type) => !type.rare);
    const start = (state.day * 3 + state.shiftsCompleted) % pool.length;
    const picked = [];
    for (let i = 0; i < count; i += 1) {
      picked.push(pool[(start + i * 3) % pool.length]);
    }
    return picked;
  }

  function renderQueuePreview() {
    const node = $("queuePreview");
    if (!node) return;
    const count = expectedCustomerCount();
    const types = previewTypes(Math.min(4, count));
    const extra = count - types.length;
    const faces = types
      .map((type) => `<span class="queue-face" title="${escapeHTML(type.tag)}">${type.emoji}</span>`)
      .join("");
    node.innerHTML = `
      <span class="queue-preview-label">IN LINE</span>
      <div class="queue-faces">
        ${faces}
        ${extra > 0 ? `<span class="queue-face more">+${extra}</span>` : ""}
      </div>
      <span class="queue-preview-note">${state.path === "owner" ? "Neighbours & regulars" : "Weekly shops & quick stops"}</span>
    `;
  }

  function renderShiftCard() {
    const card = $("shiftCard");
    if (!card) return;
    card.classList.toggle("is-owner", state.path === "owner");
    const offer = dayOffer();
    const count = expectedCustomerCount();
    const weekday = weekdayLabel();
    const dayIndex = state.shiftsCompleted % 7;

    const headlines = [
      "Monday morning rush",
      "The Tuesday trolley parade",
      "Midweek top-up dash",
      "Thursday's little chaos",
      "The Friday trolley derby",
      "Saturday family hour",
      "The Sunday treat run"
    ];
    let title = headlines[dayIndex];
    let desc = "A steady line of weekly shops. A good day to find your rhythm.";
    let type = "Mercadona · Checkout";
    let button = "Start shift <span>→</span>";
    let note = "Keep the queue moving and the five-star reviews coming.";

    if (state.path === "manager") {
      title = "The manager's shift";
      desc = managerGoalReady()
        ? "One good shift from the big chair. Paco has already warmed up your scanner."
        : "Paco is on the till beside you. Show head office what this store can do.";
      type = "Management · Checkout";
      button = "Start management shift <span>→</span>";
      note = "Your fast-track review is based on shift rating.";
    } else if (state.path === "owner") {
      title = `Open up ${state.owner.name}`;
      desc = "Your shop, your prices, your till. The neighbours expect the usual.";
      type = "Owner shift";
      button = "Open the doors <span>→</span>";
      note = state.owner.helper ? "Loli is in. Coffee is on." : "No helper today. It's all you.";
    }

    $("shiftCardTitle").textContent = title;
    $("shiftCardDesc").textContent = desc;
    $("shiftTypePill").textContent = type;
    const goals = [
      `Serve ${count} customers`,
      state.path === "owner" ? "Keep the barrio smiling" : "Build a hot combo",
      state.path === "manager" ? "Target 4.0★ or better" : "Finish every basket"
    ];
    $("shiftGoals").innerHTML = goals.map((goal) => `<li>${goal}</li>`).join("");
    const metaCustomers = $("shiftMetaCustomers");
    if (metaCustomers) metaCustomers.textContent = `${count} customers · ${weekday.toLowerCase()}`;
    if ($("shiftMetaOffer")) $("shiftMetaOffer").textContent = `Offer: ${offer.name} −20%`;
    if ($("startShiftBtn")) $("startShiftBtn").innerHTML = button;
    renderQueuePreview();
    if ($("sceneNote")) $("sceneNote").textContent = note;
  }

  function renderCareerCard() {
    const card = $("careerCard");
    if (!card) return;
    card.classList.remove("goal-ready");
    const isOwner = state.path === "owner";
    const isManager = state.path === "manager";
    const rankIndex = rankIndexForXp(state.xp);
    const rank = RANKS[rankIndex];
    const nextRank = RANKS[rankIndex + 1];
    const avgManager = managerAverage();
    const avgOwner = ownerAverage();
    let title = "The ladder";
    let kicker = "CURRENT POSITION";
    let careerTitle = rank.name;
    let levelBadge = `LV. ${rankIndex + 1}`;
    let bar = nextRank ? clamp((state.xp - rank.xp) / (nextRank.xp - rank.xp), 0, 1) : 1;
    let currentLabel = `${state.xp} XP`;
    let nextLabel = nextRank ? `${Math.max(0, nextRank.xp - state.xp)} XP to ${nextRank.name}` : "Top of the ladder";
    let paths = [];
    let goalHTML = "";
    let buttonLabel = "View career path";

    if (isOwner) {
      const shop = shopLevelInfo(state.owner.lifetimeRevenue);
      title = "The owner's log";
      kicker = "FOUNDER · DAY " + Math.max(1, state.owner.shifts + 1);
      careerTitle = state.owner.name;
      levelBadge = shop.label.replace("SHOP ", "");
      bar = shop.progress;
      currentLabel = moneyShort(state.owner.lifetimeRevenue) + " earned";
      nextLabel = shop.next ? `${moneyShort(shop.next.min - state.owner.lifetimeRevenue)} to ${shop.next.name}` : "Neighbourhood legend";
      paths = [
        `<span class="path-chip active">🏪 Your own place</span>`,
        `<span class="path-chip locked">Mercadona: resigned</span>`
      ];
      const shiftPct = clamp(state.owner.shifts / OWNER_GOAL_SHIFTS, 0, 1);
      const profitPct = ownerProfitGoalPct();
      const ratingPct = clamp(avgOwner / MANAGER_GOAL_RATING, 0, 1);
      const progress = (shiftPct + profitPct + ratingPct) / 3;
      goalHTML = `
        <div class="career-goal">
          <div class="career-goal-top"><span>SHOP GOAL</span><span>${state.owner.shifts}/${OWNER_GOAL_SHIFTS} shifts · ${money(state.owner.lifetimeProfit)} / ${money(OWNER_GOAL_PROFIT)}</span></div>
          <p>${state.owner.goalComplete || state.owner.endingSeen ? "You made it. The barrio has a new landmark." : `Keep ${MANAGER_GOAL_RATING.toFixed(1)}★ average to earn the neighbourhood's blessing.`}</p>
          <div class="goal-mini-bar"><i style="width:${state.owner.goalComplete ? 100 : Math.round(progress * 100)}%"></i></div>
        </div>`;
      buttonLabel = "Open the founder's log";
    } else if (isManager) {
      title = "The fast track";
      kicker = "MANAGEMENT TRACK";
      careerTitle = managerGoalReady() ? "Gerente de Tienda" : rank.name;
      levelBadge = managerGoalReady() ? "READY" : `LV. ${rankIndex + 1}`;
      paths = [
        `<span class="path-chip active">📈 Management track</span>`,
        `<span class="path-chip locked">Corner shop: not taken</span>`
      ];
      const shiftPct = clamp(state.manager.shifts / MANAGER_GOAL_SHIFTS, 0, 1);
      const ratingPct = clamp(avgManager / MANAGER_GOAL_RATING, 0, 1);
      const progress = (shiftPct * 0.55) + (ratingPct * 0.45);
      goalHTML = `
        <div class="career-goal">
          <div class="career-goal-top"><span>PROMOTION REVIEW</span><span>${state.manager.shifts}/${MANAGER_GOAL_SHIFTS} shifts · ${avgManager.toFixed(1)}★</span></div>
          <p>${managerGoalReady() ? "The review is glowing. Carmen is holding the keys to the store." : `Hold at least ${MANAGER_GOAL_RATING.toFixed(1)}★ across three management shifts.`}</p>
          <div class="goal-mini-bar"><i style="width:${managerGoalReady() ? 100 : Math.round(progress * 100)}%"></i></div>
        </div>`;
      buttonLabel = "View management path";
    } else {
      const shiftsToFork = Math.max(0, 4 - state.shiftsCompleted);
      const decisionPct = clamp(state.shiftsCompleted / 4, 0, 1);
      paths = [
        `<span class="path-chip${branchAvailable() ? " active" : ""}">🏢 Mercadona ladder</span>`,
        `<span class="path-chip${branchAvailable() ? " active" : ""}">🏪 Your own shop</span>`
      ];
      goalHTML = `
        <div class="career-goal">
          <div class="career-goal-top"><span>${branchAvailable() ? "CAREER CROSSROAD" : "NEXT MILESTONE"}</span><span>${branchAvailable() ? "Ready" : `${state.shiftsCompleted}/4 shifts`}</span></div>
          <p>${branchAvailable() ? "Carmen has two envelopes. One steady pay-cheque, one set of shop keys." : `Work ${shiftsToFork} more shift${shiftsToFork === 1 ? "" : "s"} to unlock the career decision.`}</p>
          <div class="goal-mini-bar"><i style="width:${branchAvailable() ? 100 : Math.round(decisionPct * 100)}%"></i></div>
        </div>`;
    }

    if (managerGoalReady() && isManager) {
      card.classList.add("goal-ready");
      nextLabel = "Final review ready";
      bar = 1;
    }
    if (ownerGoalReady() && isOwner) {
      card.classList.add("goal-ready");
    }

    $("careerCardTitle").textContent = title;
    $("careerKicker").textContent = kicker;
    $("careerTitle").textContent = careerTitle;
    $("careerLevel").textContent = levelBadge;
    $("hubXpFill").style.width = `${bar * 100}%`;
    $("xpCurrent").textContent = currentLabel;
    $("xpNext").textContent = nextLabel;
    $("rankMedal").textContent = isOwner ? "🏪" : "M";
    $("careerPaths").innerHTML = paths.join("");
    const pathsContainer = $("careerPaths");
    const existingGoal = card.querySelector(".career-goal");
    if (existingGoal) existingGoal.remove();
    if (goalHTML) pathsContainer.insertAdjacentHTML("beforebegin", goalHTML);
    if ($("careerBtn")) $("careerBtn").innerHTML = `${buttonLabel} <span>→</span>`;
  }

  function renderUpgradeGrid() {
    const grid = $("upgradeGrid");
    if (!grid) return;
    if ($("upgradeMoney")) $("upgradeMoney").textContent = state.money.toFixed(2);
    grid.innerHTML = CHECKOUT_UPGRADES.map((upgrade) => {
      const owned = state.upgrades.includes(upgrade.id);
      const canAfford = state.money >= upgrade.cost;
      const disabled = owned || !canAfford;
      return `
        <button class="upgrade-tile${owned ? " installed" : ""}" type="button" data-upgrade="${upgrade.id}" ${disabled ? "disabled" : ""} title="${escapeHTML(upgrade.desc)}">
          <span class="upgrade-icon">${upgrade.icon}</span>
          <span class="upgrade-name">${escapeHTML(upgrade.name)}</span>
          <span class="upgrade-desc">${escapeHTML(upgrade.desc)}</span>
          <span class="upgrade-price">${owned ? "Installed ✓" : money(upgrade.cost)}</span>
        </button>
      `;
    }).join("");
  }

  function renderOwnerStrip() {
    const strip = $("ownerStrip");
    if (!strip) return;
    strip.classList.toggle("hidden", state.path !== "owner");
    if (state.path !== "owner") return;
    if ($("ownerStripName")) $("ownerStripName").textContent = state.owner.name;
    if ($("ownerStripMarkup")) $("ownerStripMarkup").textContent = `+${Math.round((state.owner.markup - 1) * 100)}%`;
    if ($("ownerStripHelper")) {
      $("ownerStripHelper").textContent = state.owner.helper ? "Loli ✓" : "Not hired";
    }
  }

  function renderBranchBanner() {
    const banner = $("branchBanner");
    if (!banner) return;
    banner.classList.toggle("hidden", !branchAvailable());
  }

  function renderNotice() {
    let title = "A note from Carmen";
    let text = NOTICE_QUOTES[0].text;
    let signature = NOTICE_QUOTES[0].signature;
    let icon = "📝";

    if (branchAvailable()) {
      title = "Two envelopes";
      text = "“Four shifts. The promotion paperwork is ready. So is the deed to Tía Manoli's old shop. Take your time — but not too much.”";
      signature = "— Carmen, store manager";
      icon = "✉️";
    } else if (state.path === "owner") {
      const quotes = [
        "“The first customer is always the neighbour who says she's just browsing. She is not.”",
        "“Put the coffee near the door. People buy twice as much when they can smell it.”",
        "“If the shelves are full and the radio is low, the barrio stays. It's science.”"
      ];
      title = "Tía Manoli's ledger";
      text = quotes[state.owner.shifts % quotes.length];
      signature = "— Tía Manoli, founder emerita";
      icon = "📒";
    } else if (state.path === "manager") {
      title = managerGoalReady() ? "Carmen's final note" : "From Carmen's desk";
      text = managerGoalReady()
        ? "“Three shifts, glowing reviews. I'm too old for this chair anyway. Come see me when you've made your coffee.”"
        : "“Paco is there to help, not to carry you. Keep those reviews above four stars and the door upstairs opens.”";
      signature = "— Carmen, store manager";
      icon = "👩🏽‍💼";
    } else {
      const note = NOTICE_QUOTES[(state.shiftsCompleted + state.day) % NOTICE_QUOTES.length];
      title = note.title;
      text = note.text;
      signature = note.signature;
    }

    if ($("noticeTitle")) $("noticeTitle").textContent = title;
    if ($("noticeText")) $("noticeText").textContent = text;
    if ($("noticeSignature")) $("noticeSignature").textContent = signature;
    if ($("noticeIcon")) $("noticeIcon").textContent = icon;

    const offer = dayOffer();
    if ($("noticeToday")) {
      $("noticeToday").innerHTML = `<span>Today's offer</span><strong>${offer.emoji} ${escapeHTML(offer.name)} −20%</strong>`;
    }
  }

  function renderHandbook() {
    const tip = HANDBOOK_TIPS[state.shiftsCompleted % HANDBOOK_TIPS.length];
    if ($("handbookTitle")) $("handbookTitle").textContent = tip.title;
    if ($("handbookText")) $("handbookText").textContent = tip.text;
  }

  function renderHubStats() {
    if ($("hubRating")) $("hubRating").textContent = state.reputation.toFixed(1);
    if ($("hubStars")) $("hubStars").textContent = starString(state.reputation);
    if ($("lastShiftValue")) {
      if (state.lastShift) {
        const delta = Number(state.lastShift.profit) || 0;
        $("lastShiftValue").textContent = `${state.lastShift.grade} · ${Number(state.lastShift.rating || 0).toFixed(1)}★ · ${delta >= 0 ? "+" : ""}${money(delta)}`;
      } else {
        $("lastShiftValue").textContent = "No shifts yet";
      }
    }
  }

  function renderHub() {
    if (!state.started) return;
    if ($("hubEyebrow")) $("hubEyebrow").textContent = `DAY ${state.day} · ${weekdayLabel()} · ${state.shiftsCompleted % 2 === 0 ? "MORNING" : "AFTERNOON"} SHIFT`;
    if ($("hubGreeting")) $("hubGreeting").textContent = hubGreeting();
    if ($("hubSub")) $("hubSub").textContent = hubSubline();
    renderHubStats();
    renderShiftCard();
    renderCareerCard();
    renderUpgradeGrid();
    renderOwnerStrip();
    renderBranchBanner();
    renderNotice();
    renderHandbook();
  }

  function buyCheckoutUpgrade(id) {
    const upgrade = CHECKOUT_UPGRADES.find((item) => item.id === id);
    if (!upgrade || state.upgrades.includes(id)) return;
    if (state.money < upgrade.cost) {
      showToast(`You need ${money(upgrade.cost - state.money)} more for that.`, { icon: "💸", type: "error" });
      sfx.error();
      return;
    }
    state.money = round2(state.money - upgrade.cost);
    state.upgrades.push(id);
    saveState();
    sfx.levelUp();
    showToast(`${upgrade.name} installed.`, { icon: upgrade.icon, type: "success" });
    renderHub();
    updateHeader();
  }

  /* =========================================================
     Live shift engine
     ========================================================= */

  const runtime = {
    shift: null,
    timer: null,
    transitionTimeout: null,
    paymentTimeout: null,
    lastFrame: 0,
    session: 0
  };

  let itemUidCounter = 0;

  function getHelperInfo() {
    if (state.path === "manager") {
      return { name: "Paco", avatar: "👨🏻‍🦱", interval: 8.2, label: "Paco is helping" };
    }
    if (state.path === "owner" && state.owner.helper) {
      return { name: "Loli", avatar: "👩🏻‍🦳", interval: 7.4, label: "Loli is helping" };
    }
    return null;
  }

  function makeBasket(type) {
    const ownerMode = state.path === "owner";
    let desired = randomInt(3, 5) + Math.floor(state.day / 4) + (type.items || 0);
    if (ownerMode) desired += 1;
    if (ownerMode && state.owner.upgrades.includes("coffeeCorner")) desired += 1;
    desired = clamp(desired, 2, 9);

    const selectedProducts = shuffle(PRODUCTS).slice(0, desired);
    const offer = dayOffer();
    if (Math.random() < 0.62 && !selectedProducts.some((product) => product.id === offer.id) && selectedProducts.length) {
      const replaceIndex = randomInt(0, selectedProducts.length - 1);
      selectedProducts[replaceIndex] = offer;
    }

    return selectedProducts.map((product) => {
      const isOffer = product.id === offer.id;
      const markup = ownerMode ? state.owner.markup : 1;
      const salePrice = round2(product.price * (isOffer ? 0.8 : 1) * markup);
      const originalPrice = round2(product.price * markup);
      return {
        uid: `item_${++itemUidCounter}`,
        product,
        isOffer,
        price: salePrice,
        originalPrice,
        cost: round2(product.price * 0.45)
      };
    });
  }

  function choosePaymentMethod(type) {
    if (type.pay) return type.pay;
    const roll = Math.random();
    if (roll < 0.54) return "card";
    if (roll < 0.82) return "cash";
    return "mobile";
  }

  function makeCustomerSpec(index) {
    let type;
    if (state.path === "owner" && state.owner.shifts === 0 && index === 0) {
      type = CUSTOMER_TYPES.find((item) => item.id === "grandma") || pick(CUSTOMER_TYPES);
    } else {
      const eligible = CUSTOMER_TYPES.filter((item) => (item.minShifts || 0) <= state.shiftsCompleted);
      type = weightedPick(eligible);
    }

    const items = makeBasket(type);
    let patience = 29 + items.length * 1.5 - Math.min(state.day * 1.15, 9);
    patience *= type.patience || 1;
    if (state.upgrades.includes("mat")) patience *= 1.12;
    if (state.path === "owner") {
      if (state.owner.upgrades.includes("facade")) patience *= 1.12;
      patience *= Math.max(0.7, 1 - (state.owner.markup - 1) * 0.92);
    }
    patience = clamp(patience, 17, 62);

    return {
      typeId: type.id,
      name: type.name,
      emoji: type.emoji,
      tag: type.tag,
      tipMultiplier: type.tip || 1,
      speechPool: type.speech || [],
      arrivalLine: pick(type.speech || ["“Hola.”"]),
      items,
      payment: choosePaymentMethod(type),
      patienceMax: round2(patience),
      status: "upcoming",
      rare: Boolean(type.rare)
    };
  }

  function buildShiftPlan() {
    const count = expectedCustomerCount();
    const queue = [];
    let lastType = "";
    for (let i = 0; i < count; i += 1) {
      let spec = makeCustomerSpec(i);
      let attempts = 0;
      while (spec.typeId === lastType && attempts < 3 && count > 1) {
        spec = makeCustomerSpec(i);
        attempts += 1;
      }
      lastType = spec.typeId;
      queue.push(spec);
    }
    return queue;
  }

  function startShift() {
    if (currentScreen === "shift" || (runtime.shift && runtime.shift.active)) return;
    stopShiftRuntime();
    runtime.session += 1;
    itemUidCounter = 0;
    const queue = buildShiftPlan();
    runtime.shift = {
      active: true,
      ended: false,
      finishing: false,
      queue,
      index: -1,
      customer: null,
      combo: 1,
      bestCombo: 1,
      lastScanAt: 0,
      scanCooldownUntil: 0,
      served: 0,
      abandoned: 0,
      starsTotal: 0,
      ratedCount: 0,
      salesCompleted: 0,
      tips: 0,
      wholesaleCost: 0,
      helperAccum: 0,
      startedAt: Date.now(),
      processing: false
    };

    if ($("scanFeedback")) $("scanFeedback").innerHTML = "";
    if ($("receiptLines")) $("receiptLines").innerHTML = '<p class="empty-receipt">Scan the first product...</p>';
    showScreen("shift");
    renderShiftTop();
    nextCustomer();
    startTicker();
    updateHeader();

    if (!state.seenTutorial) {
      state.seenTutorial = true;
      saveState();
      window.setTimeout(showTutorialModal, 260);
    }
  }

  function showTutorialModal() {
    if (currentScreen !== "shift") return;
    openModal({
      eyebrow: "YOUR FIRST SHIFT · CAJA 03",
      title: "The till won't bite.",
      lede: `Good morning, ${escapeHTML(state.playerName)}. Carmen's only advice: beep the barcodes, watch the face, and don't let the bread get squashed.`,
      body: `
        <div class="tutorial-steps">
          <div class="tutorial-step">
            <span class="tutorial-number">1</span>
            <div><strong>Scan the belt</strong><p>Click or tap each product. Fast, consecutive scans build a <em>combo</em> and earn better tips.</p></div>
          </div>
          <div class="tutorial-step">
            <span class="tutorial-number">2</span>
            <div><strong>Watch the patience bar</strong><p>Nobody likes a queue. If it empties, the customer leaves and your store rating takes the hit.</p></div>
          </div>
          <div class="tutorial-step">
            <span class="tutorial-number">3</span>
            <div><strong>Charge the basket</strong><p>All items scanned? Hit <em>Charge</em>. Card payments are a tap; cash needs the correct change.</p></div>
          </div>
        </div>
        <div class="help-note">Keyboard shortcuts: <kbd>Space</kbd> scans the next item, <kbd>Enter</kbd> charges, <kbd>Esc</kbd> pauses.</div>
      `,
      dismissible: false,
      actions: [{ label: "Take the till →", variant: "primary", onClick: () => sfx.cash() }]
    });
  }

  function startTicker() {
    if (runtime.timer) window.clearInterval(runtime.timer);
    runtime.lastFrame = performance.now();
    runtime.timer = window.setInterval(tickShift, 80);
  }

  function stopShiftRuntime() {
    if (runtime.timer) window.clearInterval(runtime.timer);
    runtime.timer = null;
    if (runtime.transitionTimeout) window.clearTimeout(runtime.transitionTimeout);
    runtime.transitionTimeout = null;
    if (runtime.paymentTimeout) window.clearTimeout(runtime.paymentTimeout);
    runtime.paymentTimeout = null;
    if (runtime.shift) {
      runtime.shift.active = false;
      runtime.shift.customer = null;
    }
  }

  function nextCustomer() {
    const shift = runtime.shift;
    if (!shift || !shift.active || shift.finishing) return;
    if (runtime.transitionTimeout) {
      window.clearTimeout(runtime.transitionTimeout);
      runtime.transitionTimeout = null;
    }
    const oldBurst = document.querySelector(".customer-served-burst");
    if (oldBurst) oldBurst.remove();

    shift.index += 1;
    if (shift.index >= shift.queue.length) {
      finishShift();
      return;
    }

    const spec = shift.queue[shift.index];
    spec.status = "current";
    const customer = {
      ...spec,
      remaining: spec.items.slice(),
      scanned: [],
      patience: spec.patienceMax,
      ratioAtPay: 1,
      paymentMode: null,
      cash: null,
      changeMistakes: 0,
      processing: null,
      paid: false,
      ending: false,
      abandoned: false,
      moodLevel: "high",
      moodLines: pick(CASHIER_MOOD_LINES.high)
    };

    shift.customer = customer;
    shift.combo = 1;
    shift.bestCombo = Math.max(1, shift.bestCombo);
    shift.lastScanAt = 0;
    shift.scanCooldownUntil = 0;
    shift.helperAccum = 0;

    renderCustomer();
    renderBelt();
    renderReceipt();
    renderRegisterAction();
    renderShiftTop();
    refreshHelperPill();
    sfx.pen();
  }

  function queueStatusClass(status) {
    return status === "current" ? "is-current" : status === "served" ? "is-done" : status === "left" ? "is-left" : "";
  }

  function renderQueueDots() {
    const shift = runtime.shift;
    if (!shift) return;
    const row = $("queueRow");
    if (row) {
      row.innerHTML = shift.queue
        .map(
          (customer) =>
            `<span class="queue-dot ${queueStatusClass(customer.status)}" title="${escapeHTML(customer.name)}">${customer.emoji}</span>`
        )
        .join("");
    }
    const dots = $("shiftDots");
    if (dots) {
      dots.innerHTML = shift.queue
        .map(
          (customer) =>
            `<span class="shift-dot ${queueStatusClass(customer.status)}" title="${escapeHTML(customer.name)}"></span>`
        )
        .join("");
    }
  }

  function currentScannedTotal() {
    const customer = runtime.shift && runtime.shift.customer;
    if (!customer) return 0;
    return round2(customer.scanned.reduce((sum, item) => sum + item.price, 0));
  }

  function currentWholesaleCost() {
    const customer = runtime.shift && runtime.shift.customer;
    if (!customer) return 0;
    return round2(customer.items.reduce((sum, item) => sum + item.cost, 0));
  }

  function renderShiftTop() {
    const shift = runtime.shift;
    if (!shift) return;
    const scannedNow = currentScannedTotal();
    if ($("shiftSales")) $("shiftSales").textContent = money(round2(shift.salesCompleted + scannedNow));
    if ($("comboValue")) $("comboValue").textContent = `x${shift.combo}`;
    if ($("comboPill")) {
      $("comboPill").classList.toggle("hot", shift.combo >= 2);
      $("comboPill").classList.toggle("super-hot", shift.combo >= 5);
    }
    if ($("customerCounter")) {
      $("customerCounter").textContent = `Customer ${Math.min(shift.index + 1, shift.queue.length)} of ${shift.queue.length}`;
    }
    renderQueueDots();
  }

  function renderCustomer() {
    const shift = runtime.shift;
    if (!shift || !shift.customer) return;
    const customer = shift.customer;
    const pay = PAY_METHODS[customer.payment] || PAY_METHODS.card;
    const vipTag =
      customer.typeId === "mystery"
        ? "<span>★ Mystery shopper</span>"
        : customer.typeId === "influencer"
        ? "<span>★ Local foodie</span>"
        : "";
    if ($("customerAvatar")) $("customerAvatar").textContent = customer.emoji;
    if ($("customerName")) $("customerName").textContent = customer.name;
    if ($("customerTags")) {
      $("customerTags").innerHTML = `<span>${escapeHTML(customer.tag)}</span><span>${pay.icon} ${pay.label}</span>${vipTag}`;
    }
    if ($("speechBubble")) $("speechBubble").textContent = customer.arrivalLine;
    if ($("customerSay")) $("customerSay").textContent = customer.moodLines;
    if ($("customerMood")) $("customerMood").textContent = "🙂";
    if ($("patiencePct")) $("patiencePct").textContent = "100%";
    if ($("patienceFill")) {
      $("patienceFill").style.width = "100%";
      $("patienceFill").className = "patience-fill";
    }
    if ($("payMethod")) $("payMethod").innerHTML = `<span>${pay.icon}</span> ${pay.label}`;
    if ($("receiptCashier")) $("receiptCashier").textContent = `Cashier: ${state.playerName}`;
    if ($("receiptTime")) {
      $("receiptTime").textContent = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
    }
    if ($("sceneNote")) {
      const helper = getHelperInfo();
      $("sceneNote").textContent = helper
        ? `${helper.name} is on the belt too. Tap items to scan.`
        : "Tap an item on the belt to scan it.";
    }
    refreshHelperPill();
  }

  function renderBelt() {
    const shift = runtime.shift;
    if (!shift || !shift.customer) return;
    const customer = shift.customer;
    const belt = $("beltItems");
    if (!belt) return;
    if (!customer.remaining.length) {
      belt.innerHTML =
        '<p class="empty-receipt" style="color:rgba(255,253,246,.55);font-family:var(--body);font-size:10px">Everything is scanned. Charge the basket.</p>';
    } else {
      belt.innerHTML = customer.remaining
        .map(
          (item, index) => `
          <button class="product-card" type="button" data-item-id="${item.uid}" style="animation-delay:${index * 35}ms" aria-label="Scan ${escapeHTML(item.product.name)}, ${money(item.price)}">
            ${item.isOffer ? '<span class="product-offer">−20%</span>' : ""}
            <span class="product-emoji">${item.product.emoji}</span>
            <span class="product-name">${escapeHTML(item.product.name)}</span>
            <span class="product-price">${money(item.price)}</span>
          </button>
        `
        )
        .join("");
    }
    if ($("itemCountLabel")) $("itemCountLabel").textContent = `${customer.remaining.length} item${customer.remaining.length === 1 ? "" : "s"}`;
    if ($("bagCount")) $("bagCount").textContent = customer.scanned.length;
    refreshHelperPill();
  }

  function refreshHelperPill() {
    const helper = getHelperInfo();
    const pill = $("helperPill");
    if (!pill) return;
    pill.classList.toggle("hidden", !helper);
    if (!helper) return;
    if ($("helperAvatar")) $("helperAvatar").textContent = helper.avatar;
    if ($("helperText")) $("helperText").textContent = helper.label;
  }

  function renderReceipt() {
    const shift = runtime.shift;
    const customer = shift && shift.customer;
    const lines = $("receiptLines");
    if (!lines) return;
    if (!customer) {
      lines.innerHTML = '<p class="empty-receipt">Scan the first product...</p>';
      if ($("receiptCount")) $("receiptCount").textContent = "0";
      if ($("receiptDiscount")) $("receiptDiscount").textContent = "−€0.00";
      if ($("receiptTotal")) $("receiptTotal").textContent = "€0.00";
      if ($("chargeTotal")) $("chargeTotal").textContent = "€0.00";
      return;
    }

    if (!customer.scanned.length) {
      lines.innerHTML = '<p class="empty-receipt">Scan the first product...</p>';
    } else {
      lines.innerHTML = customer.scanned
        .map((item) => {
          const discount = item.originalPrice > item.price ? `<small>Oferta −20% · antes ${money(item.originalPrice)}</small>` : "";
          return `
            <div class="receipt-line">
              <span class="receipt-line-name">${escapeHTML(item.product.name)}</span>
              <span class="receipt-line-price">${money(item.price)}</span>
              ${discount}
            </div>
          `;
        })
        .join("");
    }

    const total = currentScannedTotal();
    const discount = round2(customer.scanned.reduce((sum, item) => sum + Math.max(0, item.originalPrice - item.price), 0));
    if ($("receiptCount")) $("receiptCount").textContent = String(customer.scanned.length);
    if ($("receiptDiscount")) $("receiptDiscount").textContent = `−${money(discount)}`;
    if ($("receiptTotal")) $("receiptTotal").textContent = money(total);
    if ($("chargeTotal")) $("chargeTotal").textContent = money(total);
    renderRegisterAction();
    renderShiftTop();
  }

  function scanCooldown() {
    return state.upgrades.includes("scanner") ? 38 : 74;
  }

  function scanItem(uid, { auto = false } = {}) {
    const shift = runtime.shift;
    if (!shift || !shift.active || !shift.customer) return;
    const customer = shift.customer;
    if (customer.ending || customer.paid || customer.paymentMode || customer.processing) return;
    if (modalIsOpen() || document.hidden) return;
    const now = performance.now();
    if (!auto && now < shift.scanCooldownUntil) return;
    const index = customer.remaining.findIndex((item) => item.uid === uid);
    if (index < 0) return;
    const [item] = customer.remaining.splice(index, 1);
    shift.scanCooldownUntil = now + scanCooldown();
    customer.scanned.push(item);

    if (!auto) {
      if (shift.lastScanAt && now - shift.lastScanAt < 1750) {
        shift.combo = Math.min(15, shift.combo + 1);
      } else {
        shift.combo = 1;
      }
      shift.lastScanAt = now;
      shift.bestCombo = Math.max(shift.bestCombo, shift.combo);
    }

    const card = $("beltItems") && $("beltItems").querySelector(`[data-item-id="${item.uid}"]`);
    if (card) {
      card.classList.add("is-scanning");
      card.disabled = true;
      window.setTimeout(() => card.classList.add("fly-out"), auto ? 30 : 90);
      window.setTimeout(() => card.remove(), auto ? 220 : 330);
    }

    const helper = getHelperInfo();
    spawnScanFloat(`${auto ? `${helper ? helper.name : "Helper"} ⚡ ` : ""}+${money(item.price)}`, !auto && shift.combo >= 2);
    if (customer.remaining.length === 0) {
      if ($("itemCountLabel")) $("itemCountLabel").textContent = "0 items";
    } else if ($("itemCountLabel")) {
      $("itemCountLabel").textContent = `${customer.remaining.length} item${customer.remaining.length === 1 ? "" : "s"}`;
    }
    if ($("bagCount")) $("bagCount").textContent = customer.scanned.length;

    if ($("customerSay") && customer.remaining.length === 0) {
      $("customerSay").textContent = "“Perfecto. Cuando quieras.”";
    }
    if ($("sceneNote") && customer.remaining.length === 0) {
      $("sceneNote").textContent = "All scanned. Cash or card — time to charge.";
    }

    if (auto) sfx.scan(1);
    else {
      sfx.scan(shift.combo);
      if (shift.combo >= 3 && shift.combo % 3 === 0) sfx.combo();
    }

    renderReceipt();
    renderShiftTop();
    if (customer.remaining.length === 0 && $("customerMood")) {
      $("customerMood").textContent = "😊";
    }
  }

  function spawnScanFloat(text, combo = false) {
    const holder = $("scanFeedback");
    if (!holder) return;
    const node = document.createElement("span");
    node.className = `scan-float${combo ? " combo" : ""}`;
    node.textContent = text;
    node.style.left = `${randomInt(0, 55)}px`;
    node.style.top = `${randomInt(-16, 24)}px`;
    holder.appendChild(node);
    window.setTimeout(() => node.remove(), 950);
  }

  function updatePatienceUI() {
    const shift = runtime.shift;
    const customer = shift && shift.customer;
    if (!customer) return;
    const ratio = clamp(customer.patience / customer.patienceMax, 0, 1);
    if ($("patienceFill")) {
      $("patienceFill").style.width = `${ratio * 100}%`;
      $("patienceFill").className = `patience-fill${ratio <= 0.24 ? " is-danger" : ratio <= 0.52 ? " is-warn" : ""}`;
    }
    if ($("patiencePct")) $("patiencePct").textContent = pct(ratio);

    const level = ratio > 0.66 ? "high" : ratio > 0.36 ? "mid" : ratio > 0.16 ? "low" : "critical";
    if (level !== customer.moodLevel) {
      customer.moodLevel = level;
      const mood = level === "high" ? "🙂" : level === "mid" ? "😐" : level === "low" ? "😟" : "😠";
      customer.moodLines = pick(CASHIER_MOOD_LINES[level]);
      if ($("customerMood")) {
        $("customerMood").textContent = mood;
        $("customerMood").classList.remove("bump");
        void $("customerMood").offsetWidth;
        $("customerMood").classList.add("bump");
      }
      if ($("customerSay")) $("customerSay").textContent = customer.moodLines;
      if (level === "critical" && $("speechBubble")) $("speechBubble").textContent = "“¿Queda mucho?”";
    }
  }

  function tickShift() {
    const shift = runtime.shift;
    const now = performance.now();
    if (!shift) {
      runtime.lastFrame = now;
      return;
    }
    const dt = Math.min(0.24, Math.max(0, (now - runtime.lastFrame) / 1000));
    runtime.lastFrame = now;
    if (!shift.active || shift.ended || shift.finishing) return;
    if (modalIsOpen() || document.hidden) return;
    const customer = shift.customer;
    if (!customer || customer.ending || customer.paid) return;

    if (!customer.paymentMode) {
      customer.patience = Math.max(0, customer.patience - dt);
      updatePatienceUI();
      if (shift.combo > 1 && shift.lastScanAt && now - shift.lastScanAt > 3000) {
        shift.combo = 1;
        renderShiftTop();
      }
      if (customer.patience <= 0) {
        abandonCustomer();
        return;
      }
    }

    const helper = getHelperInfo();
    if (helper && !customer.paymentMode && customer.remaining.length > 0) {
      shift.helperAccum += dt;
      if (shift.helperAccum >= helper.interval) {
        shift.helperAccum = 0;
        const lucky = customer.remaining[randomInt(0, customer.remaining.length - 1)];
        if (lucky) scanItem(lucky.uid, { auto: true });
      }
    }
  }

  function abandonCustomer() {
    const shift = runtime.shift;
    if (!shift || !shift.active || !shift.customer) return;
    const customer = shift.customer;
    if (customer.ending || customer.paid) return;
    customer.ending = true;
    customer.abandoned = true;
    customer.patience = 0;
    shift.abandoned += 1;
    shift.starsTotal += 1;
    shift.ratedCount += 1;
    shift.queue[shift.index].status = "left";
    shift.combo = 1;
    state.reputation = clamp(state.reputation * 0.82 + 0.18, 1, 5);
    updatePatienceUI();
    renderShiftTop();
    renderRegisterAction();
    if ($("customerMood")) $("customerMood").textContent = "😠";
    if ($("speechBubble")) $("speechBubble").textContent = "“Me voy. Esto no es serio.”";
    if ($("sceneNote")) $("sceneNote").textContent = "They left without paying. The next customer is on the way.";
    sfx.error();

    const panel = document.querySelector(".customer-panel");
    if (panel) {
      const oldBurst = panel.querySelector(".customer-served-burst");
      if (oldBurst) oldBurst.remove();
      const burst = document.createElement("div");
      burst.className = "customer-served-burst";
      burst.innerHTML = `<strong>They left.</strong><div class="served-stars">☆ ☆ ☆ ☆ ☆</div><p>No sale · store rating down</p>`;
      panel.appendChild(burst);
      window.setTimeout(() => burst.remove(), 1350);
    }

    if (runtime.transitionTimeout) window.clearTimeout(runtime.transitionTimeout);
    runtime.transitionTimeout = window.setTimeout(nextCustomer, 1500);
  }

  function finishShift() {
    const shift = runtime.shift;
    if (!shift || shift.finishing || shift.ended) return;
    shift.finishing = true;
    shift.active = false;
    if (runtime.timer) window.clearInterval(runtime.timer);
    runtime.timer = null;
    if (shift.customer) {
      shift.customer.ending = true;
      shift.customer.paid = true;
    }
    if ($("sceneNote")) $("sceneNote").textContent = "That's the last one. Count the till.";
    window.setTimeout(() => {
      if (currentScreen === "shift") presentShiftResults();
    }, 620);
  }

  function showPauseModal() {
    if (currentScreen !== "shift" || !runtime.shift) return;
    if (modalIsOpen()) return;
    const shift = runtime.shift;
    openModal({
      eyebrow: "SHIFT PAUSED",
      title: "Hold that till.",
      body: `
        <div class="result-stat-grid">
          <div class="result-stat"><span>Customer</span><strong>${Math.min(shift.index + 1, shift.queue.length)} / ${shift.queue.length}</strong></div>
          <div class="result-stat"><span>Sales</span><strong>${money(shift.salesCompleted + currentScannedTotal())}</strong></div>
          <div class="result-stat"><span>Best combo</span><strong>x${shift.bestCombo}</strong></div>
        </div>
        <p class="modal-lede" style="margin-top:4px">The clock is stopped while this menu is open. Your customer will wait.</p>
      `,
      dismissible: true,
      actions: [
        {
          label: "Abandon shift",
          variant: "ghost",
          onClick: () => {
            window.setTimeout(confirmAbandonShift, 40);
          }
        },
        { label: "Back to the till", variant: "primary" }
      ]
    });
  }

  function confirmAbandonShift() {
    openModal({
      eyebrow: "GOODBYE, TILL",
      title: "Leave the queue?",
      body: '<p class="modal-lede" style="margin-top:0">You will lose this shift\'s pay, tips and XP. The day will not advance.</p>',
      className: "narrow",
      actions: [
        { label: "Keep working", variant: "ghost" },
        {
          label: "Abandon shift",
          variant: "red",
          onClick: () => {
            stopShiftRuntime();
            showHub();
            showToast("Shift abandoned. The till will remember.", { icon: "🚪", type: "error" });
          }
        }
      ]
    });
  }

  /* =========================================================
     Register, payment & customer service
     ========================================================= */

  function renderRegisterAction() {
    const holder = $("registerAction");
    if (!holder) return;
    const shift = runtime.shift;
    const customer = shift && shift.customer;

    if (!customer) {
      holder.innerHTML = `
        <button class="charge-btn" type="button" disabled><span>CHARGE</span><strong>€0.00</strong></button>
        <p class="register-hint">Waiting for the next customer...</p>
      `;
      return;
    }

    if (customer.ending || customer.paid) {
      holder.innerHTML = `
        <button class="charge-btn" type="button" disabled><span>NEXT</span><strong>→</strong></button>
        <p class="register-hint">Next customer, please.</p>
      `;
      return;
    }

    if (customer.paymentMode) {
      renderPaymentPanel(holder, customer);
      return;
    }

    const total = currentScannedTotal();
    const remaining = customer.remaining.length;
    const ready = remaining === 0;
    holder.innerHTML = `
      <button class="charge-btn" id="chargeBtn" type="button" ${ready ? "" : "disabled"}>
        <span>CHARGE</span>
        <strong id="chargeTotal">${money(total)}</strong>
      </button>
      <p class="register-hint" id="registerHint">${
        ready ? "Everything is scanned. Take their payment." : `Scan ${remaining} more item${remaining === 1 ? "" : "s"} to charge.`
      }</p>
    `;
  }

  function renderPaymentPanel(holder, customer) {
    const pay = PAY_METHODS[customer.payment] || PAY_METHODS.card;
    const total = currentScannedTotal();

    if (customer.paymentMode === "processing") {
      const label = customer.payment === "cash" ? "Counting the change..." : customer.payment === "mobile" ? "Waiting for the phone..." : "Terminal beep...";
      holder.innerHTML = `
        <div class="pay-panel">
          <span class="pay-kicker">${pay.icon} ${pay.label.toUpperCase()} PAYMENT</span>
          <div class="pay-total"><span>TOTAL</span><strong>${money(total)}</strong></div>
          <div class="processing"><span class="spinner"></span>${label}</div>
          <p class="pay-feedback">${escapeHTML(customer.processingNote || "Payment in progress...")}</p>
        </div>
      `;
      return;
    }

    if (customer.paymentMode === "cash") {
      const cash = customer.cash || createCashDrawer(total);
      holder.innerHTML = `
        <div class="pay-panel">
          <span class="pay-kicker">💵 CASH PAYMENT</span>
          <h4>Count the change.</h4>
          <p>They hand you a note. Pick the exact change before the queue starts sighing.</p>
          <div class="pay-total"><span>TOTAL</span><strong>${money(total)}</strong></div>
          <div class="cash-tender"><span>They hand you</span><strong>${money(cash.tender)}</strong></div>
          <div class="change-options">
            ${cash.options
              .map(
                (option) =>
                  `<button class="change-option" type="button" data-change="${option.value.toFixed(2)}">${money(option.value)}</button>`
              )
              .join("")}
          </div>
          <p class="pay-feedback" id="payFeedback">Change due: <strong>${money(cash.change)}</strong></p>
        </div>
      `;
      return;
    }

    holder.innerHTML = `
      <div class="pay-panel">
        <span class="pay-kicker">${pay.icon} ${pay.label.toUpperCase()} PAYMENT</span>
        <h4>${customer.payment === "mobile" ? "Hold the phone to the reader." : "Take the card."}</h4>
        <p>${customer.payment === "mobile" ? "The terminal is old, the phone is new. Everybody waits." : "A contactless tap and a little green light."}</p>
        <div class="pay-total"><span>TOTAL</span><strong>${money(total)}</strong></div>
        <button class="pay-confirm-btn" type="button" data-pay-confirm>${pay.icon} ${customer.payment === "mobile" ? "Tap to approve" : "Tap to charge"} · ${money(total)}</button>
        <p class="pay-feedback" id="payFeedback">${state.upgrades.includes("terminal") ? "Quiet terminal installed. It barely squeaks." : "The terminal hums nervously."}</p>
      </div>
    `;
  }

  function pickTender(total) {
    const notes = [5, 10, 20, 50];
    for (const note of notes) {
      if (note >= total + 0.75) return note;
    }
    return Math.ceil((total + 0.75) / 10) * 10;
  }

  function createCashDrawer(total) {
    const tender = pickTender(total);
    const change = round2(tender - total);
    const values = new Set([change]);
    let guard = 0;
    while (values.size < 3 && guard < 40) {
      guard += 1;
      const spread = Math.max(0.35, change * 0.55);
      const offset = round2((Math.random() * 2 - 1) * spread);
      if (Math.abs(offset) < 0.15) continue;
      const candidate = round2(Math.max(0.05, change + offset));
      if (Math.abs(candidate - change) < 0.1) continue;
      values.add(candidate);
    }
    let bump = 0.5;
    while (values.size < 3) {
      values.add(round2(change + bump));
      bump += 0.5;
    }
    return {
      tender,
      change,
      options: shuffle([...values]).map((value) => ({ value, correct: Math.abs(value - change) < 0.005 }))
    };
  }

  function startPayment() {
    const shift = runtime.shift;
    const customer = shift && shift.customer;
    if (!customer || customer.ending || customer.paid || customer.paymentMode) return;
    if (customer.remaining.length > 0) {
      showToast("Something is still on the belt.", { icon: "🛒", type: "error" });
      sfx.error();
      return;
    }
    const total = currentScannedTotal();
    customer.ratioAtPay = clamp(customer.patience / customer.patienceMax, 0, 1);
    if (customer.payment === "cash") {
      customer.paymentMode = "cash";
      customer.cash = createCashDrawer(total);
      sfx.click();
    } else {
      customer.paymentMode = "card";
      sfx.click();
    }
    renderRegisterAction();
  }

  function handleChangeClick(button) {
    const shift = runtime.shift;
    const customer = shift && shift.customer;
    if (!customer || customer.paymentMode !== "cash" || !customer.cash) return;
    if (button.disabled) return;
    const value = Number(button.dataset.change);
    if (!Number.isFinite(value)) return;
    const feedback = $("payFeedback");

    if (Math.abs(value - customer.cash.change) < 0.005) {
      button.classList.add("correct");
      customer.paymentMode = "processing";
      customer.processingNote = `Exact change. ${money(customer.cash.change)} back.`;
      if (feedback) {
        feedback.className = "pay-feedback success";
        feedback.textContent = "Exact change. They look impressed — quietly.";
      }
      sfx.cash();
      window.setTimeout(() => completePayment(), 520);
      return;
    }

    customer.changeMistakes += 1;
    button.classList.add("wrong");
    button.disabled = true;
    customer.patience = Math.max(0.8, customer.patience - 3.2);
    updatePatienceUI();
    if (feedback) {
      feedback.className = "pay-feedback error";
      feedback.textContent = customer.changeMistakes >= 2 ? "Wrong again. The queue is watching. Count carefully." : "That's not the change. Try again.";
    }
    sfx.error();
  }

  function handleCardConfirm() {
    const shift = runtime.shift;
    const customer = shift && shift.customer;
    if (!customer || customer.paymentMode !== "card" || customer.ending) return;
    customer.paymentMode = "processing";
    customer.processingNote = customer.payment === "mobile" ? "Approved. The phone buzzes." : "Approved. No PIN needed.";
    renderRegisterAction();
    sfx.click();
    const delay = state.upgrades.includes("terminal") ? 520 : 780;
    window.setTimeout(() => completePayment(), delay);
  }

  function completePayment() {
    const shift = runtime.shift;
    const customer = shift && shift.customer;
    if (!customer || customer.paid || customer.ending) return;
    if (runtime.paymentTimeout) window.clearTimeout(runtime.paymentTimeout);
    runtime.paymentTimeout = null;

    const total = round2(customer.scanned.reduce((sum, item) => sum + item.price, 0));
    const ratio = clamp(Number(customer.ratioAtPay) || 0.5, 0, 1);
    const stars = clamp(1 + ratio * 4 - customer.changeMistakes * 0.72, 1, 5);
    const combo = shift.combo;

    let tipRate = 0.035 + ratio * 0.035;
    let tip = total * tipRate * customer.tipMultiplier * (1 + Math.min(combo, 12) * 0.05);
    if (state.upgrades.includes("smile")) tip *= 1.25;
    if (state.upgrades.includes("bags")) tip += 0.2;
    if (state.path === "owner" && state.owner.upgrades.includes("neon")) tip *= 1.2;
    if (customer.changeMistakes) tip *= Math.max(0.45, 1 - customer.changeMistakes * 0.28);
    tip = Math.max(0, round2(tip));

    shift.salesCompleted = round2(shift.salesCompleted + total);
    shift.tips = round2(shift.tips + tip);
    shift.wholesaleCost = round2(shift.wholesaleCost + currentWholesaleCost());
    shift.served += 1;
    shift.starsTotal += stars;
    shift.ratedCount += 1;
    shift.bestCombo = Math.max(shift.bestCombo, combo);
    shift.queue[shift.index].status = "served";

    state.totalSales = round2(state.totalSales + total);
    state.totalTips = round2(state.totalTips + tip);
    state.totalCustomers += 1;
    state.bestCombo = Math.max(state.bestCombo, combo);
    state.reputation = clamp(state.reputation * 0.7 + stars * 0.3, 1, 5);

    customer.paid = true;
    customer.ending = true;
    customer.stars = round2(stars);
    customer.tip = tip;
    customer.paymentMode = "done";

    if (customer.typeId === "mystery" && stars >= 4.2) {
      showToast("The mystery shopper leaves a five-star note.", { icon: "🕵️", type: "gold" });
    } else if (customer.typeId === "mystery") {
      showToast("The mystery shopper leaves without a word.", { icon: "🕵️" });
    }

    renderRegisterAction();
    renderShiftTop();
    updateHeader();
    sfx.success();
    spawnScanFloat(`+${money(tip)} tip`, tip >= total * 0.09);

    const panel = document.querySelector(".customer-panel");
    if (panel) {
      const oldBurst = panel.querySelector(".customer-served-burst");
      if (oldBurst) oldBurst.remove();
      const burst = document.createElement("div");
      burst.className = "customer-served-burst";
      burst.innerHTML = `
        <strong>¡Gracias!</strong>
        <div class="served-stars">${starString(stars)}</div>
        <p>${money(total)} paid · ${tip > 0 ? `${money(tip)} tip` : "no tip"}</p>
      `;
      panel.appendChild(burst);
      window.setTimeout(() => burst.remove(), 1200);
    }

    if (runtime.transitionTimeout) window.clearTimeout(runtime.transitionTimeout);
    runtime.transitionTimeout = window.setTimeout(nextCustomer, 1250);
  }

  // __NEXT__
})();
