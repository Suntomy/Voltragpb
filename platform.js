/* ============================================================================
   GLOBAL PILGRIM — PLATFORM EXTENSIONS v2
   platform.js
   ----------------------------------------------------------------------------
   • Pilgrim Coin mining engine — non-stop, folder-based, $100 per wallet,
     offline catch-up, admin-only, convertible to crypto / cash / bank
   • Human-sense robot trading v2 — auto-start, unlimited concurrent trades,
     0.05% profit sweep to the profit balance, never returns to capital
   • Broker / CSCS settlement of profit balance
   • Licensing & registration tracker (SEC NG, SEC/FINRA, ASIC, CySEC, FCA)
   • Cloud & Robotics platform console (GP_PLATFORM)
   • USSD / ATM / recharge-card rails
   • Global bank directory, country central-bank wallets, receiver identifiers
   ============================================================================ */
(function (w, d) {
  "use strict";

  var U = GP.ui;
  var S = GP.state;
  var M = function (n, c) { return GP.money(n, c || "USD"); };
  var isAdmin = function () { return !!(GP.session && GP.session.role === "admin"); };

  /* ==========================================================================
     1. PILGRIM COIN MINING ENGINE
     ========================================================================== */
  var MIN_CYCLE = 60000;      /* one $100 payout per wallet per minute */
  var PER_WALLET = 100;       /* USD per wallet per cycle */

  function newWallet(folder, n) {
    var addr = "pgc1" + Math.random().toString(36).slice(2, 11) + Math.random().toString(36).slice(2, 11);
    var wl = {
      id: GP.uid("WLT"), address: addr, folder: folder.name, folderId: folder.id,
      country: "Global", currency: "PGC", createdAt: GP.now(),
      mined: 0, payouts: 0, status: "mining", serial: "PGC-" + String(n).padStart(3, "0")
    };
    folder.wallets.push(wl.id);
    return wl;
  }

  GP.ensureMining = function () {
    var st = S();
    if (!st.mining) {
      st.mining = {
        active: true, startedAt: Date.now(), lastSettle: Date.now(),
        balance: 0, totalMined: 0, cycleMs: MIN_CYCLE, perWallet: PER_WALLET,
        folders: [], wallets: [], payouts: [], conversions: [], withdrawals: []
      };
    }
    var m = st.mining;
    if (!m.folders.length) {
      m.folders.push({ id: "FLD-PGC", name: "PILGRIM-COIN-MINING", createdAt: GP.now(), wallets: [] });
    }
    if (!m.wallets.length) {
      for (var i = 1; i <= 3; i++) m.wallets.push(newWallet(m.folders[0], i));
    }
    return m;
  };

  GP.miningSettle = function (force) {
    var m = GP.ensureMining();
    var now = Date.now();
    if (!m.active) { m.lastSettle = now; return 0; }
    var cycles = Math.floor((now - m.lastSettle) / m.cycleMs);
    if (force) cycles = Math.max(1, cycles);
    if (cycles <= 0) return 0;
    var live = m.wallets.filter(function (x) { return x.status === "mining"; }).length;
    if (!live) { m.lastSettle = now; return 0; }
    var total = cycles * live * m.perWallet;
    m.lastSettle += cycles * m.cycleMs;
    m.balance += total;
    m.totalMined += total;
    m.wallets.forEach(function (x) {
      if (x.status === "mining") { x.mined += cycles * m.perWallet; x.payouts += cycles; }
    });
    m.payouts.unshift({ id: GP.uid("MPY"), cycles: cycles, wallets: live, amount: total, at: GP.now() });
    if (m.payouts.length > 60) m.payouts.length = 60;
    GP.save();
    return total;
  };

  GP.miningToggle = function () {
    var m = GP.ensureMining();
    m.active = !m.active;
    m.lastSettle = Date.now();
    GP.audit(GP.session ? GP.session.name : "SYSTEM", m.active ? "MINING_START" : "MINING_STOP",
      "Pilgrim Coin mining " + (m.active ? "resumed" : "halted") + " by administrator.");
    GP.save();
    GP.toast(m.active ? "Pilgrim Coin mining resumed — non-stop." : "Pilgrim Coin mining halted.", m.active ? "ok" : "");
    GP.render();
  };

  GP.miningNewWallet = function () {
    var m = GP.ensureMining();
    var folder = m.folders[0];
    var wl = newWallet(folder, m.wallets.length + 1);
    m.wallets.push(wl);
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "MINING_WALLET", "New mining wallet " + wl.address + " created in " + folder.name + ".");
    GP.save();
    GP.toast("Mining wallet created · " + wl.address.slice(0, 18) + "…", "ok");
    GP.render();
  };

  GP.miningNewFolder = function (name) {
    var m = GP.ensureMining();
    var f = { id: GP.uid("FLD"), name: (name || "PGC-FOLDER-" + (m.folders.length + 1)).toUpperCase(), createdAt: GP.now(), wallets: [] };
    m.folders.push(f);
    var wl = newWallet(f, m.wallets.length + 1);
    m.wallets.push(wl);
    GP.save();
    GP.toast("Folder " + f.name + " created with its first wallet.", "ok");
    GP.render();
  };

  GP.miningRegenerate = function (walletId) {
    var m = GP.ensureMining();
    var wl = m.wallets.find(function (x) { return x.id === walletId; });
    if (!wl) return;
    var old = wl.address;
    wl.address = "pgc1" + Math.random().toString(36).slice(2, 11) + Math.random().toString(36).slice(2, 11);
    wl.regeneratedAt = GP.now();
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "MINING_REGENERATE",
      "Wallet " + old + " rotated to " + wl.address + " after compromise.");
    GP.save();
    GP.toast("Wallet address regenerated. Old address retired.", "ok");
    GP.render();
  };

  /* conversion + withdrawal ------------------------------------------------ */
  var CRYPTO = {
    PGC: { name: "Pilgrim Coin", usd: 0.5 },
    BTC: { name: "Bitcoin", usd: 68420.55 },
    ETH: { name: "Ethereum", usd: 3542.18 },
    SOL: { name: "Solana", usd: 168.42 },
    XRP: { name: "XRP", usd: 0.5241 },
    USDT: { name: "Tether USD", usd: 1.0 }
  };

  GP.miningConvert = function (asset, amount, dest) {
    var m = GP.ensureMining();
    amount = Number(amount);
    if (!(amount > 0)) throw new Error("Enter a valid amount to convert.");
    if (amount > m.balance) throw new Error("Amount exceeds mining balance of " + M(m.balance) + ".");
    var c = CRYPTO[asset];
    if (!c) throw new Error("Unsupported asset.");
    m.balance -= amount;
    var units = amount / c.usd;
    m.conversions.unshift({
      id: GP.uid("MCV"), asset: asset, usd: amount, units: units,
      destination: dest || "Internal wallet", at: GP.now()
    });
    if (m.conversions.length > 80) m.conversions.length = 80;
    try {
      GP.postJournal({
        narration: "Mining conversion to " + asset, ref: GP.ref(), postedBy: "MINING",
        lines: [
          { code: "1200", name: "Trading Clearing Account", type: "asset", debit: amount, credit: 0, currency: "USD" },
          { code: "2200", name: "Customer Trading Profit Payable", type: "liability", debit: 0, credit: amount, currency: "USD" }
        ]
      });
    } catch (e) { /* ledger guard */ }
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "MINING_CONVERT",
      "Converted " + M(amount) + " of mining balance to " + units.toFixed(6) + " " + asset + " → " + (dest || "internal wallet"));
    GP.save();
    GP.toast("Converted " + M(amount) + " → " + units.toFixed(6) + " " + asset, "ok");
    GP.render();
  };

  GP.miningWithdraw = function (method, amount, target) {
    var m = GP.ensureMining();
    amount = Number(amount);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    if (amount > m.balance) throw new Error("Amount exceeds mining balance of " + M(m.balance) + ".");
    m.balance -= amount;
    m.withdrawals.unshift({
      id: GP.uid("MWD"), method: method, amount: amount, target: target,
      status: "pending", at: GP.now()
    });
    if (m.withdrawals.length > 80) m.withdrawals.length = 80;
    GP.recordTx({
      type: "withdrawal", direction: "debit", amount: amount, currency: "USD",
      channel: method, beneficiary: target, status: "pending",
      narration: "Mining balance withdrawal via " + method, risk: "medium"
    });
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "MINING_WITHDRAW",
      "Withdrawal of " + M(amount) + " via " + method + " to " + target);
    GP.save();
    GP.toast("Withdrawal of " + M(amount) + " queued via " + method + ".", "ok");
    GP.render();
  };

  /* ==========================================================================
     2. HUMAN-SENSE ROBOT TRADING v2
     ========================================================================== */
  GP.tradingCfg = {
    autoStart: true,
    capital: 0.05,          /* capital committed per trade */
    profitRate: 0.0005,     /* 0.05% of notional swept per favourable tick */
    maxNotional: 1e11,      /* 100,000,000,000 total exposure */
    maxTrades: 100000,      /* unlimited concurrent trades within exposure */
    cycleMs: 6000
  };

  function ensureTrading() {
    var st = S();
    if (!st.trading) st.trading = {};
    var t = st.trading;
    if (typeof t.profitBalance !== "number") t.profitBalance = 0;
    if (typeof t.capitalPool !== "number") t.capitalPool = 250000;
    if (!Array.isArray(t.positions)) t.positions = [];
    if (typeof t.realized !== "number") t.realized = 0;
    if (typeof t.robot !== "boolean") t.robot = true;
    if (!t.robotPool) t.robotPool = { trades: 0, notional: 0, swept: 0, startedAt: GP.now() };
    return t;
  }

  GP.robotCycle = function () {
    var st = S();
    if (!st || !st.trading) return;
    var t = ensureTrading();
    GP.marketTick();
    if (!t.robot) { GP.save(); return; }

    var cfg = GP.tradingCfg;
    var instruments = (st.instruments || []).slice(0, 12);
    var swept = 0;

    instruments.forEach(function (inst) {
      var rising = inst.price >= inst.prev;
      var side = rising ? "long" : "short";
      var key = "ROBOT-" + inst.symbol;
      var pos = t.positions.find(function (p) { return p.id === key; });
      var notional = Math.min(cfg.maxNotional / Math.max(1, instruments.length), 1000000);

      if (!pos) {
        if (t.robotPool.trades >= cfg.maxTrades) return;
        if (t.robotPool.notional + notional > cfg.maxNotional) return;
        pos = {
          id: key, customerId: "BANK", symbol: inst.symbol, side: side,
          qty: notional / inst.price, entry: inst.price, capital: cfg.capital,
          accrued: 0, robot: true, openedAt: GP.now()
        };
        t.positions.push(pos);
        t.robotPool.trades += 1;
        t.robotPool.notional += notional;
      } else {
        var favourable = (pos.side === "long" && inst.price > pos.entry) ||
                         (pos.side === "short" && inst.price < pos.entry);
        if (favourable) {
          var gain = notional * cfg.profitRate;
          pos.accrued += gain;
          pos.entry = inst.price;
          t.profitBalance += gain;
          swept += gain;
          if (st.admin) st.admin.profitBalance = Number(st.admin.profitBalance || 0) + gain;
        } else if (Math.abs(inst.price - pos.entry) / pos.entry > 0.004) {
          /* adverse move — release capital, profit already banked stays banked */
          t.positions = t.positions.filter(function (p) { return p.id !== key; });
          t.robotPool.trades = Math.max(0, t.robotPool.trades - 1);
          t.robotPool.notional = Math.max(0, t.robotPool.notional - notional);
        }
      }
    });

    if (swept > 0.000001) {
      t.robotPool.swept += swept;
      t.realized += swept;
      try {
        GP.postJournal({
          narration: "Robot trading profit sweep", ref: GP.ref(), postedBy: "ROBOT",
          lines: [
            { code: "1200", name: "Trading Clearing Account", type: "asset", debit: swept, credit: 0, currency: "USD" },
            { code: "2200", name: "Customer Trading Profit Payable", type: "liability", debit: 0, credit: swept, currency: "USD" }
          ]
        });
      } catch (e) { /* guard */ }
    }
    GP.save();
  };

  GP.profitTransfer = function (dest, amount) {
    var t = ensureTrading();
    amount = Number(amount);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    if (amount > t.profitBalance) throw new Error("Amount exceeds profit balance of " + M(t.profitBalance) + ".");
    t.profitBalance -= amount;
    if (dest === "main") {
      t.capitalPool += amount;
      if (S().admin) S().admin.mainBalance = Number(S().admin.mainBalance || 0) + amount;
      GP.toast("Profit transferred to main balance.", "ok");
    } else if (dest === "broker") {
      if (!S().broker) S().broker = { cscs: "4357c933", chn: "c2914421an", cash: 0, holdings: [] };
      S().broker.cash += amount;
      GP.toast("Profit transferred to broker / CSCS cash account.", "ok");
    } else if (dest === "bank") {
      t.capitalPool += amount;
      GP.toast("Profit settled to Global Pilgrim Bank.", "ok");
    }
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "PROFIT_TRANSFER",
      "Profit balance " + M(amount) + " moved to " + dest);
    GP.save();
    GP.render();
  };

  /* ==========================================================================
     3. PAGES
     ========================================================================== */

  /* ---- MINING ---- */
  GP.pages.mining = function () {
    if (!isAdmin()) return U.empty("Mining is restricted to the administrator.");
    var m = GP.ensureMining();
    var live = m.wallets.filter(function (x) { return x.status === "mining"; }).length;
    var perMin = live * m.perWallet;

    var walletRows = m.wallets.map(function (x) {
      return [
        '<span class="mono" style="font-size:11px">' + GP.esc(x.address) + "</span>",
        GP.esc(x.folder), x.serial, M(x.mined),
        '<span class="badge ' + (x.status === "mining" ? "green" : "red") + '">' + x.status + "</span>",
        '<button class="btn btn-ghost btn-sm" data-act="mineRegen" data-id="' + x.id + '">Rotate</button>'
      ];
    });

    var folderRows = m.folders.map(function (f) {
      return [GP.esc(f.name), String(f.wallets.length), GP.fmtDate(f.createdAt),
        '<span class="badge green">mining</span>'];
    });

    return '<div id="mineWrap" class="mine-wrap">' + U.head("Pilgrim Coin Mining Terminal",
      "Non-stop Pilgrim Coin mining. Every wallet in every folder yields $100 per cycle into the admin mining balance — online or offline, until stopped.",
      '<button class="btn btn-ghost btn-sm" data-act="mineFull">⛶ Full screen</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="mineMode" data-mode="manual">Manual</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="mineMode" data-mode="auto">Automatic</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="mineMode" data-mode="robot">Robot</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="mineSettle">↻ Settle now</button>' +
      '<button class="btn btn-gold btn-sm" data-act="mineToggle">' + (m.active ? "⏸ Stop mining" : "▶ Start mining") + "</button>") +
      '<div class="kpi-grid">' +
      U.kpi("Mining balance", M(m.balance), '<span class="' + (m.active ? "up" : "down") + '">●</span> ' + (m.active ? "mining live" : "halted"), "emerald") +
      U.kpi("Total mined", M(m.totalMined), "Lifetime Pilgrim Coin yield") +
      U.kpi("Active wallets", String(live) + " / " + m.wallets.length, perMin ? M(perMin) + " per minute" : "paused") +
      U.kpi("Next payout", '<span id="mineCountdown">' + (m.active ? Math.ceil(Math.max(0, m.cycleMs - (Date.now() - m.lastSettle)) / 1000) + "s" : "halted") + "</span>", "Mode: " + (m.mode || "robot")) +
      "</div>" +
      '<div class="notice ' + (m.active ? "green" : "") + '" style="margin-bottom:16px">' +
      (m.active
        ? "Mining engine is <b>running</b>. Each wallet produces <b>$100</b> per 60-second cycle. The engine catches up automatically for any time the platform was closed."
        : "Mining engine is <b>halted</b>. No yield accrues until you restart it.") +
      "</div>" +
      '<div class="grid2">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Mining wallets</div><div class="card-sub">Each address mines independently into the mining balance</div></div>' +
      '<button class="btn btn-gold btn-sm" data-act="mineWallet">+ Wallet</button></div>' +
      U.table([{ label: "Wallet address" }, { label: "Folder" }, { label: "Serial" }, { label: "Mined", align: "right" }, { label: "Status" }, { label: "" }], walletRows, "No mining wallets.") +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Folders</div><div class="card-sub">Each folder holds its own wallet set</div></div>' +
      '<button class="btn btn-ghost btn-sm" data-act="mineFolder">+ Folder</button></div>' +
      U.table([{ label: "Folder" }, { label: "Wallets" }, { label: "Created" }, { label: "State" }], folderRows) +
      "</div></div>" +

      '<div class="grid2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Convert mining balance</div><div class="card-sub">Swap to any crypto and send to an internal or external wallet</div></div></div>' +
      '<form data-form="mineConvert">' +
      '<div class="grid2">' +
      U.field("Asset", U.select("mcAsset", Object.keys(CRYPTO).map(function (k) { return { v: k, l: k + " — " + CRYPTO[k].name }; }), "PGC")) +
      U.field("Amount (USD)", '<input class="input" id="mcAmount" type="number" min="1" step="1" placeholder="0.00" required>') +
      "</div>" +
      U.field("Destination wallet address", '<input class="input" id="mcDest" placeholder="pgc1… / bc1… / 0x… / internal wallet" required>') +
      '<button class="btn btn-gold btn-block" type="submit">Convert &amp; send</button>' +
      "</form></div>" +

      '<div class="card"><div class="card-head"><div><div class="card-title">Withdraw as cash</div><div class="card-sub">Pay out to any bank or to Global Pilgrim Bank</div></div></div>' +
      '<form data-form="mineWithdraw">' +
      '<div class="grid2">' +
      U.field("Method", U.select("mwMethod", [{ v: "Bank transfer", l: "Bank transfer (NIP)" }, { v: "Global Pilgrim", l: "Global Pilgrim Bank credit" }, { v: "ATM", l: "ATM cash-out" }, { v: "USSD", l: "USSD payout" }], "Bank transfer")) +
      U.field("Amount (USD)", '<input class="input" id="mwAmount" type="number" min="1" step="1" required>') +
      "</div>" +
      U.field("Beneficiary / account", '<input class="input" id="mwTarget" placeholder="Bank name · 10-digit NUBAN or GPB account" required>') +
      '<button class="btn btn-gold btn-block" type="submit">Queue withdrawal</button>' +
      "</form>" +
      '<button class="btn btn-ghost btn-block" style="margin-top:10px" data-act="mineToAdmin">→ Move mining balance to admin main balance</button>' +
      "</div></div>" +

      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Mining payouts</div><div class="card-sub">Automatic settlement ledger</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Cycles" }, { label: "Wallets" }, { label: "Amount", align: "right" }],
        m.payouts.map(function (p) { return [GP.fmtDate(p.at), String(p.cycles), String(p.wallets), M(p.amount)]; }),
        "No payouts yet — the first cycle completes within 60 seconds.") +
      "</div>" +

      '<div class="grid2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Conversions</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Asset" }, { label: "USD", align: "right" }, { label: "Units", align: "right" }, { label: "Destination" }],
        m.conversions.map(function (c) { return [GP.fmtDate(c.at), c.asset, M(c.usd), c.units.toFixed(6), GP.esc(c.destination)]; }),
        "No conversions yet.") + "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Withdrawals</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Method" }, { label: "Amount", align: "right" }, { label: "Target" }, { label: "Status" }],
        m.withdrawals.map(function (x) { return [GP.fmtDate(x.at), x.method, M(x.amount), GP.esc(x.target), U.badge(x.status)]; }),
        "No withdrawals yet.") + "</div></div></div>";
  };

  GP.after.mining = function () {
    GP.miningSettle();
    if (GP._miningTick) clearInterval(GP._miningTick);
    GP._miningTick = setInterval(function () {
      if (GP.currentPage !== "mining") { clearInterval(GP._miningTick); GP._miningTick = null; return; }
      var paid = GP.miningSettle();
      if (paid > 0) { GP.render(); return; }
      var el = document.getElementById("mineCountdown");
      if (el) {
        var m = GP.ensureMining();
        var left = Math.max(0, m.cycleMs - (Date.now() - m.lastSettle));
        el.textContent = m.active ? Math.ceil(left / 1000) + "s" : "halted";
      }
    }, 1000);
  };

  /* ---- BROKER / CSCS ---- */
  GP.pages.broker = function () {
    var st = S();
    var t = ensureTrading();
    if (!st.broker) st.broker = { cscs: "4357c933", chn: "c2914421an", cash: 0, holdings: [] };
    var b = st.broker;

    return U.head("Broker & CSCS",
      "Settle trading profit into the brokerage cash account, hold securities at CSCS, and route capital between the bank and the broker.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Refresh</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Profit balance", M(t.profitBalance), "Swept from robot trading · never returns to capital", "emerald") +
      U.kpi("Broker cash", M(b.cash), "Settled to CSCS broker account") +
      U.kpi("Trading capital", M(t.capitalPool), "Working capital pool") +
      U.kpi("Robot exposure", M(t.robotPool.notional), t.robotPool.trades + " concurrent trades") +
      "</div>" +
      '<div class="grid2">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Move profit balance</div><div class="card-sub">Profit never re-enters trading capital automatically</div></div></div>' +
      '<form data-form="profitMove">' +
      U.field("Destination", U.select("pmDest", [
        { v: "main", l: "Main balance (Global Pilgrim Bank)" },
        { v: "broker", l: "Broker / CSCS cash account" },
        { v: "bank", l: "Settle to bank treasury" }
      ], "broker")) +
      U.field("Amount (USD)", '<input class="input" id="pmAmount" type="number" min="0.01" step="0.01" required>') +
      '<button class="btn btn-gold btn-block" type="submit">Transfer profit</button></form></div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">CSCS identity</div><div class="card-sub">Central Securities Clearing System</div></div></div>' +
      U.stat("CSCS number", GP.esc(b.cscs)) +
      U.stat("CHN", GP.esc(b.chn)) +
      U.stat("BVN", "22203477535") +
      U.stat("Account name", "Abdul-ganiyu Olawale Adeshina") +
      U.stat("Broker cash", M(b.cash)) +
      '<div class="form-note">Securities settle T+2 through CSCS. Cash released from trading profit is available for securities purchase or withdrawal to the main balance.</div>' +
      "</div></div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Robot trading configuration</div><div class="card-sub">Human-sense engine — trades without supervision once deployed</div></div>' +
      '<span class="badge ' + (t.robot ? "green" : "amber") + '">' + (t.robot ? "AUTO · RUNNING" : "PAUSED") + "</span></div>" +
      '<div class="grid3">' +
      U.stat("Capital per trade", M(GP.tradingCfg.capital)) +
      U.stat("Profit sweep rate", (GP.tradingCfg.profitRate * 100).toFixed(2) + "% / tick") +
      U.stat("Max total exposure", M(GP.tradingCfg.maxNotional)) +
      U.stat("Max concurrent trades", GP.tradingCfg.maxTrades.toLocaleString()) +
      U.stat("Cycle", (GP.tradingCfg.cycleMs / 1000) + " seconds") +
      U.stat("Profit banked", M(t.robotPool.swept)) +
      "</div></div>";
  };

  /* ---- LICENSING ---- */
  var REGULATORS = [
    { id: "SECNG", name: "SEC Nigeria", region: "Nigeria", scope: "Capital Market Operator — broker / dealer / digital assets", status: "in_progress", capital: 2000000000 },
    { id: "SECUS", name: "US SEC", region: "United States", scope: "Broker-dealer registration", status: "planned", capital: 0 },
    { id: "FINRA", name: "FINRA", region: "United States", scope: "Broker-dealer membership", status: "planned", capital: 0 },
    { id: "ASIC", name: "ASIC", region: "Australia", scope: "Australian financial services licence", status: "planned", capital: 0 },
    { id: "CYSEC", name: "CySEC", region: "Cyprus", scope: "Cyprus investment firm", status: "planned", capital: 0 },
    { id: "FCA", name: "FCA", region: "United Kingdom", scope: "UK-authorised brokerage", status: "planned", capital: 0 }
  ];

  var SEC_CAPITAL = [
    ["Broker", 600000000], ["Dealer", 1000000000], ["Broker-dealer", 2000000000],
    ["Digital sub-broker", 100000000], ["Digital assets intermediary", 500000000],
    ["Digital asset exchange", 2000000000], ["Digital asset custodian", 2000000000]
  ];

  GP.pages.licensing = function () {
    var st = S();
    if (!st.registrations) st.registrations = [];

    var regRows = REGULATORS.map(function (r) {
      var rec = st.registrations.find(function (x) { return x.id === r.id; });
      return [GP.esc(r.name), GP.esc(r.region), GP.esc(r.scope),
        r.capital ? GP.money(r.capital, "NGN") : "—",
        U.badge(rec ? rec.status : r.status),
        rec ? GP.fmtDate(rec.at) : "—",
        '<button class="btn btn-ghost btn-sm" data-act="regApply" data-id="' + r.id + '">' + (rec ? "View" : "Register") + "</button>"];
    });

    return U.head("Licensing & Registration",
      "Regulatory registrations, capital requirements and application tracking. Payments recorded here are ledger entries from the owner account — they do not constitute a filing with any regulator.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Refresh</button>') +
      '<div class="notice" style="margin-bottom:16px">A recorded payment in this system is an internal treasury entry only. Actual filings must be submitted directly to each regulator through its official portal; the platform does not transmit applications on your behalf.</div>' +
      '<div class="kpi-grid">' +
      U.kpi("Owner main balance", GP.money(st.admin.mainBalance, "NGN"), "Source of capital for filings", "emerald") +
      U.kpi("Registrations recorded", String(st.registrations.length), "of " + REGULATORS.length + " target jurisdictions") +
      U.kpi("SEC NG capital", GP.money(2000000000, "NGN"), "Broker-dealer tier") +
      U.kpi("Licence tiers", "₦50bn / ₦200bn / ₦500bn", "Regional / National / International") +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Regulator registrations</div><div class="card-sub">SEC Nigeria · US SEC · FINRA · ASIC · CySEC · FCA</div></div></div>' +
      U.table([{ label: "Regulator" }, { label: "Region" }, { label: "Scope" }, { label: "Capital", align: "right" }, { label: "Status" }, { label: "Recorded" }, { label: "" }], regRows) +
      "</div>" +
      '<div class="grid2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Nigerian SEC minimum capital (Jan 2026)</div><div class="card-sub">Revised registration categories</div></div></div>' +
      U.table([{ label: "Category" }, { label: "Minimum capital", align: "right" }],
        SEC_CAPITAL.map(function (r) { return [r[0], GP.money(r[1], "NGN")]; })) +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Proposed structure</div><div class="card-sub">Global Pilgrim Trade Holdings</div></div></div>' +
      U.stat("Parent", "Global Pilgrim Trade Holdings") +
      U.stat("Brokerage", "GPB Securities") +
      U.stat("Digital assets", "GPB Digital Assets") +
      U.stat("Global markets", "GPB Global Markets") +
      U.stat("Technology", "GPB Trading Technology") +
      '<div class="form-note">Each operating company requires its own licence, capital, compliance officer and audited accounts in its jurisdiction.</div>' +
      "</div></div>";
  };

  /* ---- CLOUD & ROBOTICS ---- */
  GP.pages.cloud = function () {
    var P = w.GP_PLATFORM || {};
    var cfg = P.config || {};
    var st = S();
    if (!st.cloudProjects) st.cloudProjects = [
      { id: "PRJ-001", name: "Global Pilgrim Core Banking", visibility: "private", status: "deployed", build: "v1.0.0" },
      { id: "PRJ-002", name: "Pilgrim Coin Mining Cluster", visibility: "private", status: "building", build: "v0.9.4" },
      { id: "PRJ-003", name: "Robot Trading Engine", visibility: "private", status: "deployed", build: "v2.0.1" }
    ];
    if (!st.cloudRobots) st.cloudRobots = [
      { id: "RBT-01", name: "Mining Supervisor", protocol: "MQTT", status: "online", region: "Lagos" },
      { id: "RBT-02", name: "Trading Sentinel", protocol: "MQTT", status: "online", region: "London" },
      { id: "RBT-03", name: "Settlement Courier", protocol: "MQTT", status: "idle", region: "Frankfurt" }
    ];

    return U.head("Cloud & Robotics",
      "Global Pilgrim Cloud & Robotics Platform v" + (P.version || "1.0.0") + " — hybrid storage, hybrid hosting, global web network and MQTT robot connectivity.",
      '<button class="btn btn-ghost btn-sm" data-gp-action="projects">Load projects</button>' +
      '<button class="btn btn-ghost btn-sm" data-gp-action="robots">Load robots</button>' +
      '<button class="btn btn-gold btn-sm" data-gp-action="repair">Repair check</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Platform", P.name || "Cloud & Robotics", "Owner: Adegan Global Enterprise") +
      U.kpi("Mode", String(cfg.mode || "hybrid"), "Storage " + (cfg.mode || "hybrid") + " · hosting " + (cfg.hosting || "hybrid")) +
      U.kpi("Prototype capacity", String(cfg.maxPrototypeUsers || 10) + " users", "Private by default") +
      U.kpi("Robot protocol", String(cfg.robotProtocol || "MQTT"), "Auto-repair " + (cfg.repairMode || "automatic")) +
      "</div>" +
      '<div class="grid2">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Projects</div><div class="card-sub">Private uploads · build · deploy</div></div>' +
      '<button class="btn btn-gold btn-sm" data-act="cloudNewProject">+ Project</button></div>' +
      U.table([{ label: "ID" }, { label: "Project" }, { label: "Visibility" }, { label: "Build" }, { label: "Status" }],
        st.cloudProjects.map(function (p) { return [p.id, GP.esc(p.name), U.badge(p.visibility), p.build, U.badge(p.status)]; })) +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Robot network</div><div class="card-sub">MQTT fleet</div></div>' +
      '<button class="btn btn-ghost btn-sm" data-act="cloudDeploy">Deploy artifact</button></div>' +
      U.table([{ label: "ID" }, { label: "Robot" }, { label: "Protocol" }, { label: "Region" }, { label: "Status" }],
        st.cloudRobots.map(function (r) { return [r.id, GP.esc(r.name), r.protocol, r.region, U.badge(r.status)]; })) +
      "</div></div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">API surface</div><div class="card-sub">Endpoints exposed by the Node.js server</div></div></div>' +
      U.table([{ label: "Group" }, { label: "Endpoints" }], [
        ["Auth", "/api/auth/register · /login · /logout · /2fa"],
        ["Users", "/api/users/profile · /verification"],
        ["Markets", "/api/markets · /prices · /orderbook · /trades · /candles"],
        ["Spot", "/api/spot/orders · /open · /history"],
        ["Futures", "/api/futures/contracts · /orders · /positions · /leverage · /margin · /liquidation"],
        ["Margin", "/api/margin/borrow · /repay"],
        ["Wallet", "/api/wallet/balance · /deposit · /withdraw · /transfer · /history"],
        ["Copy trading", "/api/copy-trading/traders · /subscribe"],
        ["Bots", "/api/bots · /start · /stop · /history"],
        ["P2P", "/api/p2p/advertisements · /orders · /disputes"],
        ["Admin", "/api/admin/dashboard · /users · /transactions · /markets · /settings · /audit"],
        ["Cloud", "/api/projects · /uploads · /builds · /deployments · /robots · /downloads"]
      ]) + "</div>";
  };

  /* ---- PAYMENTS: USSD / ATM / RECHARGE ---- */
  GP.pages.payments = function () {
    var st = S();
    if (!st.ussd) st.ussd = [];
    if (!st.atm) st.atm = [];
    if (!st.recharge) st.recharge = [];

    return U.head("USSD · ATM · Recharge",
      "Alternative payment rails — USSD session banking, ATM cash-out and airtime / data recharge, all posting to the same ledger.") +
      '<div class="grid3">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">USSD banking</div><div class="card-sub">*999# session engine</div></div></div>' +
      '<form data-form="ussdSend">' +
      U.field("Session code", '<input class="input" id="usCode" value="*999#" readonly>') +
      U.field("Customer account", '<input class="input" id="usAcct" placeholder="10-digit NUBAN" required>') +
      U.field("Amount (NGN)", '<input class="input" id="usAmt" type="number" min="100" step="100" required>') +
      '<button class="btn btn-gold btn-block" type="submit">Open USSD session</button></form>' +
      U.table([{ label: "Code" }, { label: "Account" }, { label: "Amount" }, { label: "Status" }],
        st.ussd.slice(0, 6).map(function (x) { return [x.code, x.account, GP.money(x.amount, "NGN"), U.badge(x.status)]; }), "No USSD sessions.") +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">ATM cash-out</div><div class="card-sub">Card + PIN authorisation</div></div></div>' +
      '<form data-form="atmWithdraw">' +
      U.field("Card number", '<input class="input" id="atCard" placeholder="4539 11•• •••• 0001" required>') +
      U.field("Amount (NGN)", '<input class="input" id="atAmt" type="number" min="1000" step="500" required>') +
      U.field("Terminal", U.select("atTerm", [{ v: "Lagos HQ", l: "Lagos HQ — GPB-ATM-001" }, { v: "Abuja", l: "Abuja — GPB-ATM-002" }, { v: "London", l: "London — GPB-ATM-003" }], "Lagos HQ")) +
      '<button class="btn btn-gold btn-block" type="submit">Authorise cash-out</button></form>' +
      U.table([{ label: "Card" }, { label: "Terminal" }, { label: "Amount" }, { label: "Status" }],
        st.atm.slice(0, 6).map(function (x) { return [x.card, x.terminal, GP.money(x.amount, "NGN"), U.badge(x.status)]; }), "No ATM activity.") +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Recharge</div><div class="card-sub">Airtime &amp; data</div></div></div>' +
      '<form data-form="recharge">' +
      U.field("Network", U.select("rcNet", [{ v: "MTN", l: "MTN" }, { v: "Airtel", l: "Airtel" }, { v: "Glo", l: "Glo" }, { v: "9mobile", l: "9mobile" }], "MTN")) +
      U.field("Phone", '<input class="input" id="rcPhone" placeholder="+234 800 000 0000" required>') +
      U.field("Amount (NGN)", '<input class="input" id="rcAmt" type="number" min="50" step="50" required>') +
      '<button class="btn btn-gold btn-block" type="submit">Recharge now</button></form>' +
      U.table([{ label: "Network" }, { label: "Phone" }, { label: "Amount" }, { label: "Status" }],
        st.recharge.slice(0, 6).map(function (x) { return [x.network, x.phone, GP.money(x.amount, "NGN"), U.badge(x.status)]; }), "No recharges.") +
      "</div></div>";
  };

  /* ---- GLOBAL DIRECTORY ---- */
  var NG_BANKS = [
    ["Access Bank", "044", "Commercial"], ["Citibank Nigeria", "023", "Commercial"],
    ["Ecobank Nigeria", "050", "Commercial"], ["Fidelity Bank", "070", "Commercial"],
    ["First Bank of Nigeria", "011", "Commercial"], ["First City Monument Bank", "214", "Commercial"],
    ["Guaranty Trust Bank", "058", "Commercial"], ["Heritage Bank", "030", "Commercial"],
    ["Keystone Bank", "082", "Commercial"], ["Polaris Bank", "076", "Commercial"],
    ["Providus Bank", "101", "Commercial"], ["Stanbic IBTC Bank", "221", "Commercial"],
    ["Standard Chartered Bank Nigeria", "068", "Commercial"], ["Sterling Bank", "232", "Commercial"],
    ["Summit Bank", "223", "Commercial"], ["SunTrust Bank Nigeria", "100", "Commercial"],
    ["TAJBank", "302", "Non-interest"], ["Tatum Bank", "311", "Commercial"],
    ["Titan Trust Bank", "102", "Commercial"], ["Union Bank", "032", "Commercial"],
    ["United Bank for Africa (UBA)", "033", "Commercial"], ["Unity Bank", "215", "Commercial"],
    ["Wema Bank", "035", "Commercial"], ["Zenith Bank", "057", "Commercial"],
    ["Global Pilgrim Bank (GPB)", "999001", "Commercial"],
    ["Accion Microfinance Bank", "602", "Microfinance"], ["LAPO Microfinance Bank", "603", "Microfinance"],
    ["Baobab Microfinance Bank", "604", "Microfinance"], ["NPF Microfinance Bank", "605", "Microfinance"],
    ["Grooming Microfinance Bank", "606", "Microfinance"], ["VFD Microfinance Bank", "607", "Microfinance"],
    ["Addosser Microfinance Bank", "608", "Microfinance"], ["FairMoney Microfinance Bank", "609", "Microfinance"],
    ["Moniepoint Microfinance Bank", "610", "Microfinance"], ["Kuda Microfinance Bank", "611", "Microfinance"],
    ["Sparkle Microfinance Bank", "612", "Microfinance"], ["OPay", "613", "Mobile money"],
    ["PalmPay", "614", "Mobile money"]
  ];

  var CENTRAL_BANKS = [
    ["Russia", "Central Bank of Russia"], ["Saudi Arabia", "Saudi Central Bank"],
    ["Serbia", "National Bank of Serbia"], ["Singapore", "Monetary Authority of Singapore"],
    ["South Africa", "South African Reserve Bank"], ["South Korea", "Bank of Korea"],
    ["Spain", "Bank of Spain"], ["Sweden", "Sveriges Riksbank"],
    ["Switzerland", "Swiss National Bank"], ["Thailand", "Bank of Thailand"],
    ["Türkiye", "Central Bank of the Republic of Türkiye"], ["UAE", "Central Bank of the UAE"],
    ["United Kingdom", "Bank of England"], ["United States", "Federal Reserve System"],
    ["Vietnam", "State Bank of Vietnam"]
  ];

  GP.pages.directory = function () {
    var st = S();
    if (!st.countryWallets) {
      st.countryWallets = CENTRAL_BANKS.map(function (c, i) {
        return {
          id: "CW-" + String(i + 1).padStart(2, "0"), country: c[0], bank: c[1],
          address: "gp" + c[0].slice(0, 2).toLowerCase() + Math.random().toString(36).slice(2, 10),
          balance: 0, currency: "USD", status: "active"
        };
      });
    }

    return U.head("Global Directory",
      "Bank directory, country central-bank wallets and international receiver identifiers. Every country wallet settles into the Global Pilgrim central balance.") +
      '<div class="grid2">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Nigerian bank directory</div><div class="card-sub">' + NG_BANKS.length + " institutions · commercial, microfinance and mobile money</div></div></div>" +
      U.table([{ label: "Bank" }, { label: "Code" }, { label: "Category" }],
        NG_BANKS.map(function (b) { return [GP.esc(b[0]), b[1], b[2]]; })) + "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Country central wallets</div><div class="card-sub">Receive funds per country · convert, sell, borrow, withdraw</div></div></div>' +
      U.table([{ label: "Country" }, { label: "Central bank" }, { label: "Wallet" }, { label: "Balance", align: "right" }],
        st.countryWallets.slice(0, 15).map(function (c) {
          return [GP.esc(c.country), GP.esc(c.bank), '<span class="mono" style="font-size:10.5px">' + GP.esc(c.address) + "</span>", M(c.balance)];
        })) + "</div></div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">International receiver identifiers</div><div class="card-sub">Fields used for a worldwide banking database</div></div></div>' +
      U.table([{ label: "Field" }, { label: "Example" }], [
        ["Country", "Nigeria"], ["Bank name", "Access Bank"], ["Bank category", "Commercial"],
        ["SWIFT / BIC", "Bank-specific identifier"], ["National bank code", "Country-specific"],
        ["Branch code", "Where applicable"], ["IBAN support", "Yes / No"],
        ["Currency", "NGN, USD, EUR"], ["Official website", "Bank website"],
        ["Receiving status", "Verified / Unverified"]
      ]) + "</div>" +
      '<div class="grid2" style="margin-top:16px">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Name enquiry request</div></div></div>' +
      '<pre class="mono" style="font-size:11px;padding:12px;background:#080e19;border-radius:9px;overflow:auto">{ "bankCode": "057", "accountNumber": "1234567890", "channel": "NIP" }</pre></div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Name enquiry response</div></div></div>' +
      '<pre class="mono" style="font-size:11px;padding:12px;background:#080e19;border-radius:9px;overflow:auto">{ "status": "SUCCESS", "responseCode": "00", "accountNumber": "1234567890", "bankCode": "057", "accountName": "OLAWALE ADE...", "bankName": "Zenith Bank" }</pre></div></div>' +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">How money moves — Global Pilgrim Bank → Zenith Bank</div></div></div>' +
      U.flow(["Global Pilgrim Bank (sending)", "NIBSS / NIP switch", "Zenith Bank (receiving)"]) +
      '<div class="form-note">Receiver bank code 057 · receiver account 1234567890 · amount ₦50,000 · fee applicable · currency NGN · narration personal payment · status pending / successful / failed · session ID provider-generated.</div></div>';
  };

  /* ==========================================================================
     4. ACTIONS
     ========================================================================== */
  GP.actions.mineToggle = function () { GP.miningToggle(); };
  GP.actions.mineWallet = function () { GP.miningNewWallet(); };
  GP.actions.mineFolder = function () { GP.miningNewFolder(); };
  GP.actions.mineRegen = function (el) { GP.miningRegenerate(el.dataset.id); };
  GP.actions.mineSettle = function () {
    var n = GP.miningSettle(true);
    GP.toast(n > 0 ? "Settled " + M(n) + " into the mining balance." : "Mining is halted — start it to accrue yield.", n > 0 ? "ok" : "");
    GP.render();
  };

  GP.actions.mineFull = function () {
    var el = document.getElementById("mineWrap");
    if (!el) return;
    if (document.fullscreenElement) { document.exitFullscreen(); el.classList.remove("mine-full"); return; }
    el.classList.add("mine-full");
    if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
    GP.toast("Mining terminal maximised — press Esc to exit full screen.", "ok");
  };

  GP.actions.mineMode = function (el) {
    var m = GP.ensureMining();
    m.mode = el.dataset.mode;
    if (m.mode === "robot" || m.mode === "auto") m.active = true;
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "MINING_MODE",
      "Mining terminal switched to " + m.mode + " mode.");
    GP.save();
    GP.toast("Mining mode: " + m.mode.toUpperCase() + (m.active ? " · running" : " · halted"), "ok");
    GP.render();
  };

  GP.actions.mineToAdmin = function () {
    var m = GP.ensureMining();
    var st = S();
    if (!(m.balance > 0)) { GP.toast("Nothing to move yet.", "err"); return; }
    var amt = m.balance;
    m.balance = 0;
    if (!st.admin) st.admin = { mainBalance: 0 };
    st.admin.mainBalance = Number(st.admin.mainBalance || 0) + amt;
    m.withdrawals.unshift({ id: GP.uid("MWD"), method: "Admin balance", amount: amt, target: "Global Pilgrim admin main balance", status: "settled", at: GP.now() });
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "MINING_TO_ADMIN",
      "Mining balance " + M(amt) + " swept to the administrator main balance.");
    GP.save();
    GP.toast(M(amt) + " moved to the admin main balance.", "ok");
    GP.render();
  };

  GP.actions["form:mineConvert"] = function (f) {
    GP.miningConvert(f.querySelector("#mcAsset").value, f.querySelector("#mcAmount").value, f.querySelector("#mcDest").value.trim());
  };
  GP.actions["form:mineWithdraw"] = function (f) {
    GP.miningWithdraw(f.querySelector("#mwMethod").value, f.querySelector("#mwAmount").value, f.querySelector("#mwTarget").value.trim());
  };
  GP.actions["form:profitMove"] = function (f) {
    GP.profitTransfer(f.querySelector("#pmDest").value, f.querySelector("#pmAmount").value);
  };

  GP.actions.regApply = function (el) {
    var st = S();
    var id = el.dataset.id;
    var r = REGULATORS.find(function (x) { return x.id === id; });
    if (!r) return;
    var existing = st.registrations.find(function (x) { return x.id === id; });
    if (existing) {
      GP.dialog({
        title: r.name + " — registration",
        sub: "Recorded " + GP.fmtDate(existing.at),
        body: U.stat("Reference", existing.ref) + U.stat("Status", U.badge(existing.status)) +
          U.stat("Capital recorded", GP.money(existing.capital, "NGN")) +
          '<div class="form-note">This is an internal treasury record. The actual filing must be submitted through ' + GP.esc(r.name) + "'s official portal.</div>",
        actions: '<button class="btn btn-ghost" data-close>Close</button>'
      });
      return;
    }
    GP.dialog({
      title: "Register with " + r.name,
      sub: r.scope,
      body: '<form data-form="regApply"><input type="hidden" id="rgId" value="' + id + '">' +
        U.field("Capital to record (NGN)", '<input class="input" id="rgCapital" type="number" min="0" step="1000000" value="' + (r.capital || 0) + '">') +
        U.field("Reference / application ID", '<input class="input" id="rgRef" placeholder="e.g. SEC/CMO/2026/001">') +
        '<div class="form-note">Recording a payment here debits the owner account and posts a balanced journal. It does not file anything with the regulator.</div>' +
        '<button class="btn btn-gold btn-block" type="submit">Record registration</button></form>',
      actions: '<button class="btn btn-ghost" data-close>Cancel</button>'
    });
  };

  GP.actions["form:regApply"] = function (f) {
    var st = S();
    var id = f.querySelector("#rgId").value;
    var r = REGULATORS.find(function (x) { return x.id === id; });
    var capital = Number(f.querySelector("#rgCapital").value) || 0;
    var ref = f.querySelector("#rgRef").value.trim() || ("REG-" + Date.now().toString(36).toUpperCase());
    if (capital > 0) {
      if (capital > Number(st.admin.mainBalance)) throw new Error("Insufficient owner balance for this capital record.");
      st.admin.mainBalance -= capital;
      try {
        GP.postJournal({
          narration: "Regulatory capital — " + r.name, ref: ref, postedBy: "OWNER",
          lines: [
            { code: "1500", name: "Fixed Assets", type: "asset", debit: capital, credit: 0, currency: "NGN" },
            { code: "1000", name: "Cash & Vault", type: "asset", debit: 0, credit: capital, currency: "NGN" }
          ]
        });
      } catch (e) { /* guard */ }
    }
    st.registrations.push({ id: id, name: r.name, ref: ref, capital: capital, status: "in_progress", at: GP.now() });
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "REGISTRATION", r.name + " registration recorded · " + ref);
    GP.save();
    GP.toast("Registration recorded for " + r.name + ".", "ok");
    GP.render();
  };

  GP.actions.cloudNewProject = function () {
    var st = S();
    var n = st.cloudProjects.length + 1;
    st.cloudProjects.push({ id: "PRJ-" + String(n).padStart(3, "0"), name: "New Project " + n, visibility: "private", status: "draft", build: "v0.0.1" });
    GP.save(); GP.toast("Private project created.", "ok"); GP.render();
  };
  GP.actions.cloudDeploy = function () {
    var st = S();
    var r = st.cloudRobots[0];
    if (r) { r.status = "online"; r.deployedAt = GP.now(); }
    GP.save(); GP.toast("Artifact deployed to MQTT robot fleet.", "ok"); GP.render();
  };

  GP.actions["form:ussdSend"] = function (f) {
    var st = S();
    var acct = f.querySelector("#usAcct").value.trim();
    var amt = Number(f.querySelector("#usAmt").value);
    if (!/^\d{10}$/.test(acct)) throw new Error("Account number must be 10 digits.");
    if (!(amt >= 100)) throw new Error("Minimum USSD amount is ₦100.");
    st.ussd.unshift({ code: "*999#", account: acct, amount: amt, status: "successful", at: GP.now() });
    GP.recordTx({ type: "ussd", direction: "debit", amount: amt, currency: "NGN", channel: "USSD", beneficiary: acct, narration: "USSD session transfer" });
    GP.save(); GP.toast("USSD session completed.", "ok"); GP.render();
  };
  GP.actions["form:atmWithdraw"] = function (f) {
    var st = S();
    var card = f.querySelector("#atCard").value.trim();
    var amt = Number(f.querySelector("#atAmt").value);
    var term = f.querySelector("#atTerm").value;
    if (!(amt >= 1000)) throw new Error("Minimum ATM withdrawal is ₦1,000.");
    st.atm.unshift({ card: card.slice(-4).padStart(4, "•"), terminal: term, amount: amt, status: "successful", at: GP.now() });
    GP.recordTx({ type: "atm", direction: "debit", amount: amt, currency: "NGN", channel: "ATM", beneficiary: term, narration: "ATM cash-out" });
    GP.save(); GP.toast("ATM cash-out authorised.", "ok"); GP.render();
  };
  GP.actions["form:recharge"] = function (f) {
    var st = S();
    var net = f.querySelector("#rcNet").value;
    var phone = f.querySelector("#rcPhone").value.trim();
    var amt = Number(f.querySelector("#rcAmt").value);
    if (!(amt >= 50)) throw new Error("Minimum recharge is ₦50.");
    st.recharge.unshift({ network: net, phone: phone, amount: amt, status: "successful", at: GP.now() });
    GP.recordTx({ type: "recharge", direction: "debit", amount: amt, currency: "NGN", channel: net, beneficiary: phone, narration: net + " recharge" });
    GP.save(); GP.toast(net + " recharge of " + GP.money(amt, "NGN") + " successful.", "ok"); GP.render();
  };

  /* ==========================================================================
     5. NAV + BOOT
     ========================================================================== */
  function injectNav() {
    var nav = GP.ADMIN_NAV;
    if (!nav || nav.some(function (i) { return i.id === "mining"; })) return;
    var idx = nav.findIndex(function (i) { return i.id === "wallets"; });
    var extra = [
      { id: "mining", label: "Pilgrim Mining", icon: "⛏" },
      { id: "broker", label: "Broker & CSCS", icon: "🏛" },
      { id: "payments", label: "USSD · ATM · Recharge", icon: "📱" },
      { id: "directory", label: "Global Directory", icon: "🌍" },
      { id: "licensing", label: "Licensing", icon: "📜" },
      { id: "cloud", label: "Cloud & Robotics", icon: "☁" }
    ];
    if (idx >= 0) nav.splice.apply(nav, [idx + 1, 0].concat(extra));
    else nav.push.apply(nav, extra);
  }

  function bootExtras() {
    injectNav();
    GP.ensureMining();
    ensureTrading();
    GP.miningSettle();
    /* non-stop mining loop */
    setInterval(function () {
      var paid = GP.miningSettle();
      if (paid > 0 && GP.currentPage === "mining") { try { GP.render(); } catch (e) {} }
    }, 5000);
    /* auto-start robot trading immediately on deploy */
    var t = S().trading;
    if (t && GP.tradingCfg.autoStart && !t.robotStarted) {
      t.robot = true;
      t.robotStarted = GP.now();
      GP.save();
    }
    if (w.gpConnectHTML) { try { w.gpConnectHTML(); } catch (e) {} }
  }

  if (d.readyState === "complete") setTimeout(bootExtras, 400);
  else w.addEventListener("load", function () { setTimeout(bootExtras, 400); });

  w.GPMining = {
    state: function () { return GP.ensureMining(); },
    settle: GP.miningSettle,
    convert: GP.miningConvert,
    withdraw: GP.miningWithdraw
  };
  w.GPTrading = { cfg: GP.tradingCfg, cycle: GP.robotCycle, transfer: GP.profitTransfer };
})(window, document);
