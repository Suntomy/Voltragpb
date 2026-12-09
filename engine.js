/* ============================================================================
   GLOBAL PILGRIM — engine.js
   Shared UI helpers · trading robot · live network terminal · wallet mining
   ============================================================================ */
(function () {
  "use strict";
  const GP = window.GP;
  if (!GP) return;

  /* ------------------------------------------------------------------ */
  /* UI helpers                                                         */
  /* ------------------------------------------------------------------ */
  const U = GP.ui = {};

  U.esc = GP.esc;

  U.head = function (title, sub, actions) {
    return '<div class="page-head"><div><h2>' + GP.esc(title) + "</h2>" +
      (sub ? "<p>" + GP.esc(sub) + "</p>" : "") + "</div>" +
      (actions ? '<div class="flex gap10" style="flex-wrap:wrap">' + actions + "</div>" : "") + "</div>";
  };

  U.kpi = function (label, value, foot, tone) {
    return '<div class="kpi"><div class="kpi-label"><span>' + GP.esc(label) + "</span>" +
      '<span class="' + (tone || "gold") + '">●</span></div>' +
      '<div class="kpi-value">' + value + "</div>" +
      (foot ? '<div class="kpi-foot">' + foot + "</div>" : "") + "</div>";
  };

  U.badge = function (status) {
    const s = String(status || "").toLowerCase();
    const map = {
      successful: "green", success: "green", active: "green", approved: "green", licensed: "green",
      open: "green", posted: "green", online: "green", verified: "green", settled: "green",
      pending: "amber", review: "amber", processing: "amber", medium: "amber", under_review: "amber",
      failed: "red", rejected: "red", frozen: "red", restricted: "red", high: "red", blocked: "red",
      closed: "blue", reviewed: "blue", low: "blue", dormant: "blue"
    };
    return '<span class="badge ' + (map[s] || "gold") + '">' + GP.esc(status || "—") + "</span>";
  };

  U.risk = function (level) {
    const n = level === "high" ? 3 : level === "medium" ? 2 : 1;
    let h = '<div class="risk-meter">';
    for (let i = 0; i < 3; i++) h += '<i class="' + (i < n ? (n === 3 ? "hi" : n === 2 ? "mid" : "on") : "") + '"></i>';
    return h + "</div>";
  };

  U.table = function (cols, rows, emptyText) {
    if (!rows || !rows.length) return '<div class="empty">' + GP.esc(emptyText || "No records found.") + "</div>";
    return '<div class="table-wrap"><table><thead><tr>' +
      cols.map(c => "<th" + (c.align ? ' style="text-align:' + c.align + '"' : "") + ">" + GP.esc(c && c.label != null ? c.label : c) + "</th>").join("") +
      "</tr></thead><tbody>" + rows.map(r => "<tr>" + r.map((cell, i) => {
        const c = cols[i] || {};
        return "<td" + (c.align ? ' style="text-align:' + c.align + '"' : "") + ">" + (cell == null ? "—" : cell) + "</td>";
      }).join("") + "</tr>").join("") + "</tbody></table></div>";
  };

  U.empty = text => '<div class="empty">' + GP.esc(text || "Nothing here yet.") + "</div>";

  U.stat = function (label, value, tone) {
    return '<div class="stat-line"><span>' + GP.esc(label) + "</span><b" + (tone ? ' class="' + tone + '"' : "") + ">" + value + "</b></div>";
  };

  U.avatar = function (name) {
    const initials = String(name || "GP").split(/\s+/).map(s => s[0]).slice(0, 2).join("").toUpperCase();
    return '<div class="avatar" style="width:32px;height:32px;font-size:11px">' + GP.esc(initials) + "</div>";
  };

  U.tabs = function (items, active) {
    return '<div class="tabs">' + items.map(i =>
      '<button class="tab' + (i.id === active ? " active" : "") + '" data-act="' + (i.act || "tab") + '" data-tab="' + i.id + '">' + GP.esc(i.label) + "</button>"
    ).join("") + "</div>";
  };

  U.field = function (label, inner, hint) {
    return '<div class="field"><label>' + GP.esc(label) + "</label>" + inner + (hint ? '<div class="form-note">' + GP.esc(hint) + "</div>" : "") + "</div>";
  };

  U.input = function (id, opts) {
    opts = opts || {};
    return '<input class="input" id="' + id + '" type="' + (opts.type || "text") + '"' +
      (opts.placeholder ? ' placeholder="' + GP.esc(opts.placeholder) + '"' : "") +
      (opts.value != null ? ' value="' + GP.esc(opts.value) + '"' : "") +
      (opts.step ? ' step="' + opts.step + '"' : "") + (opts.min != null ? ' min="' + opts.min + '"' : "") + ">";
  };

  U.select = function (id, options, selected) {
    return '<select class="input" id="' + id + '">' + options.map(o => {
      const v = typeof o === "string" ? o : (o.value != null ? o.value : o.v);
      const l = typeof o === "string" ? o : (o.label != null ? o.label : (o.l != null ? o.l : o.value));
      return '<option value="' + GP.esc(v) + '"' + (String(v) === String(selected) ? " selected" : "") + ">" + GP.esc(l) + "</option>";
    }).join("") + "</select>";
  };

  U.curOptions = () => Object.keys(GP.CUR).map(c => ({ value: c, label: c + " — " + GP.CUR[c].name }));

  U.bankOptions = () => GP.BANKS.map(b => ({ value: b.name, label: b.name + " (" + b.code + ")" }));

  U.flow = function (steps, activeIdx) {
    return '<div class="steps">' + steps.map((s, i) =>
      '<div class="step ' + (i < activeIdx ? "done" : i === activeIdx ? "active" : "") + '">' +
      '<div class="step-dot">' + (i < activeIdx ? "✓" : i + 1) + "</div>" +
      '<div class="step-body"><b>' + GP.esc(s.title) + "</b><span>" + GP.esc(s.desc) + "</span></div></div>"
    ).join("") + "</div>";
  };

  /* ------------------------------------------------------------------ */
  /* Trading engine                                                     */
  /* ------------------------------------------------------------------ */
  GP.unrealisedPL = function () {
    const st = GP.state();
    if (!st || !st.trading) return 0;
    return (st.trading.positions || []).reduce((sum, p) => {
      const inst = st.instruments.find(i => i.symbol === p.symbol);
      const px = inst ? inst.price : p.entry;
      return sum + (Number(px) - Number(p.entry)) * Number(p.qty);
    }, 0);
  };

  GP.marketTick = function () {
    const st = GP.state();
    if (!st || !st.trading) return;
    st.instruments.forEach(inst => {
      const drift = (Math.random() - 0.495) * inst.vol * 2;
      inst.prev = inst.price;
      let next = inst.price * (1 + drift);
      if (inst.symbol === "PGC") next = Math.max(0.35, Math.min(0.72, next));
      if (inst.symbol === "GPSC") next = Math.max(4.2, Math.min(6.4, next));
      inst.price = Number(next.toFixed(inst.price < 10 ? 4 : 2));
      inst.history.push(inst.price);
      if (inst.history.length > 64) inst.history.shift();
    });
    st.trading.pgcPrice = (st.instruments.find(i => i.symbol === "PGC") || {}).price || 0.5;
    st.trading.gpscPrice = (st.instruments.find(i => i.symbol === "GPSC") || {}).price || 5;
    st.trading.unrealized = GP.unrealisedPL();
    st.trading.lastTick = GP.now();
  };

  GP.robotCycle = function () {
    const st = GP.state();
    if (!st || !st.trading || !st.trading.robot) return;
    GP.marketTick();
    const pgc = st.instruments.find(i => i.symbol === "PGC");
    const gpsc = st.instruments.find(i => i.symbol === "GPSC");
    [pgc, gpsc].forEach(inst => {
      if (!inst) return;
      const rising = inst.price >= inst.prev;
      const owners = st.customers.filter(c => c.status === "active" && c.role !== "owner");
      const target = owners[0] || st.customers[0];
      if (!target) return;
      const pos = (st.trading.positions || []).find(p => p.customerId === target.id && p.symbol === inst.symbol);
      if (rising && !pos) GP.openPosition(target.id, inst.symbol, 20);
      else if (!rising && pos) GP.closePosition(pos.id);
    });
    GP.save();
  };

  GP.openPosition = function (customerId, symbol, qty) {
    const st = GP.state();
    const inst = st.instruments.find(i => i.symbol === symbol);
    if (!inst) throw new Error("Instrument not found.");
    qty = Number(qty);
    if (!(qty > 0)) throw new Error("Enter a valid quantity.");
    const notional = qty * inst.price;
    const customer = GP.customer(customerId);
    if (!customer) throw new Error("Customer not found.");
    if (customer.role !== "owner") {
      const usd = GP.accountsOf(customerId).find(a => a.currency === "USD");
      if (!usd || usd.balance < notional) throw new Error("Insufficient USD trading balance. Fund your domiciliary account first.");
      usd.balance = Number(usd.balance) - notional;
    }
    const existing = (st.trading.positions || []).find(p => p.customerId === customerId && p.symbol === symbol);
    if (existing) {
      existing.entry = (Number(existing.entry) * Number(existing.qty) + notional) / (Number(existing.qty) + qty);
      existing.qty = Number(existing.qty) + qty;
    } else {
      st.trading.positions = st.trading.positions || [];
      st.trading.positions.push({ id: GP.uid("POS"), customerId, symbol, name: inst.name, qty, entry: inst.price, openedAt: GP.now() });
    }
    st.trading.trades = st.trading.trades || [];
    st.trading.trades.unshift({ id: GP.uid("TRD"), customerId, symbol, side: "BUY", qty, price: inst.price, at: GP.now(), pnl: 0 });
    GP.audit(customerId, "TRADE_OPEN", "BUY " + qty + " " + symbol + " @ " + GP.money(inst.price, "USD"));
    GP.save(true);
    return true;
  };

  GP.closePosition = function (positionId) {
    const st = GP.state();
    const idx = (st.trading.positions || []).findIndex(p => p.id === positionId);
    if (idx < 0) throw new Error("Position not found.");
    const pos = st.trading.positions[idx];
    const inst = st.instruments.find(i => i.symbol === pos.symbol);
    const px = inst ? inst.price : pos.entry;
    const pnl = (px - pos.entry) * pos.qty;
    const proceeds = px * pos.qty;
    const customer = GP.customer(pos.customerId);
    if (customer) {
      customer.profitBalance = Number(customer.profitBalance || 0) + pnl;
      if (customer.role !== "owner") {
        const usd = GP.accountsOf(customer.id).find(a => a.currency === "USD");
        if (usd) usd.balance = Number(usd.balance) + proceeds;
      }
    }
    st.admin.profitBalance = Number(st.admin.profitBalance || 0) + pnl;
    st.trading.realized = Number(st.trading.realized || 0) + pnl;
    st.trading.trades.unshift({ id: GP.uid("TRD"), customerId: pos.customerId, symbol: pos.symbol, side: "SELL", qty: pos.qty, price: px, at: GP.now(), pnl });
    st.trading.positions.splice(idx, 1);
    if (Math.abs(pnl) > 0.001) {
      try {
        GP.postJournal({
          narration: "Trading settlement — " + pos.symbol + " P&L", ref: GP.ref(), postedBy: "TRADING_ENGINE",
          lines: [
            { code: "1200", name: "Trading & Market Clearing", type: "asset", debit: Math.max(0, pnl), credit: Math.max(0, -pnl), currency: "USD" },
            { code: "2200", name: "Customer Trading Profit Payable", type: "liability", debit: Math.max(0, -pnl), credit: Math.max(0, pnl), currency: "USD" }
          ]
        });
      } catch (e) { /* ignored */ }
    }
    GP.audit(pos.customerId, "TRADE_CLOSE", "SELL " + pos.qty + " " + pos.symbol + " @ " + GP.money(px, "USD") + " · P&L " + GP.money(pnl, "USD"));
    GP.save(true);
    return pnl;
  };

  GP.startTrading = function () {
    if (GP._tradeTimer) clearInterval(GP._tradeTimer);
    GP._tradeTimer = setInterval(() => {
      if (!GP.session) return;
      const st = GP.state();
      if (st.trading.robot) GP.robotCycle(); else GP.marketTick();
      if (["trading", "overview", "pnl", "home"].includes(GP.currentPage)) {
        if (GP.after[GP.currentPage]) { try { GP.after[GP.currentPage](); } catch (e) {} }
      }
    }, 6000);
  };

  /* ------------------------------------------------------------------ */
  /* Wallet mining                                                      */
  /* ------------------------------------------------------------------ */
  GP.mineWallet = function (walletId, customerId) {
    const st = GP.state();
    const wallet = st.wallets.find(w => w.id === walletId);
    if (!wallet) throw new Error("Wallet not found.");
    const amount = Number(wallet.rate || 50);
    const cur = wallet.currency === "PGC" ? "USD" : wallet.currency;
    let acct = GP.accountsOf(customerId).find(a => a.currency === cur);
    if (!acct) {
      acct = {
        id: GP.uid("ACC"), number: "0" + String(1000000000 + st.accounts.length + 1).slice(-9),
        customerId, currency: cur, type: "Domiciliary", balance: 0, status: "active",
        limit: cur === "NGN" ? 5000000 : 50000, openedAt: GP.now(), branch: "Lagos HQ"
      };
      st.accounts.push(acct);
    }
    acct.balance = Number(acct.balance) + amount;
    wallet.mined = Number(wallet.mined || 0) + amount;
    wallet.lastMined = GP.now();
    st.walletFolders = st.walletFolders || [];
    const folder = wallet.country + " — " + wallet.currency;
    if (!st.walletFolders.includes(folder)) st.walletFolders.push(folder);
    GP.recordTx({
      type: "wallet_mining", channel: "Satellite " + (wallet.network || "6G-001"),
      customerId, accountId: acct.id, direction: "in", amount, currency: cur, fee: 0,
      status: "successful", fromBank: "Wallet Mining Pool", fromAccount: wallet.address,
      toBank: "Global Pilgrim Bank", toAccount: acct.number,
      toName: (GP.customer(customerId) || {}).name || "Customer",
      narration: "Wallet mining yield — " + wallet.country + " · " + wallet.network,
      risk: "low", maker: customerId, checker: "SYSTEM", sessionId: "MINE-" + Date.now().toString(36).toUpperCase()
    });
    GP.postJournal({
      narration: "Wallet mining yield — " + wallet.address, ref: GP.ref(), postedBy: "MINING_POOL",
      lines: [
        { code: "1000", name: "Cash & Settlement Assets", type: "asset", debit: amount, credit: 0, currency: cur },
        { code: "2000-" + acct.number, name: "Deposit — " + (GP.customer(customerId) || {}).name, type: "liability", debit: 0, credit: amount, currency: cur }
      ]
    });
    GP.audit(customerId, "WALLET_MINED", wallet.address + " · " + amount + " " + cur + " → " + acct.number);
    GP.notify("Wallet yield credited", amount + " " + cur + " mined from " + wallet.country + " wallet.");
    GP.save(true);
    return { amount, currency: cur, account: acct, folder };
  };

  /* ------------------------------------------------------------------ */
  /* Live network terminal                                              */
  /* ------------------------------------------------------------------ */
  GP.terminalStop = null;

  GP.startTerminal = function (canvas, feedEl) {
    if (!canvas) return;
    if (GP.terminalStop) GP.terminalStop();
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    let w = 0, h = 0, raf = null, frame = 0;
    const nodes = [
      { id: "SAT", label: "SATELLITE", x: 0.5, y: 0.14, color: "#e8b64c" },
      { id: "6G", label: "6G-001", x: 0.22, y: 0.30, color: "#22d3a5" },
      { id: "5G", label: "5G-001", x: 0.78, y: 0.30, color: "#22d3a5" },
      { id: "WIFI", label: "WI-FI", x: 0.10, y: 0.58, color: "#3b82f6" },
      { id: "BT", label: "BLUETOOTH", x: 0.90, y: 0.58, color: "#3b82f6" },
      { id: "IR", label: "INFRARED", x: 0.28, y: 0.82, color: "#f5a524" },
      { id: "ETH", label: "ETHERNET", x: 0.72, y: 0.82, color: "#f5a524" },
      { id: "CORE", label: "CORE BANK", x: 0.5, y: 0.50, color: "#ffffff" },
      { id: "NIP", label: "NIBSS / NIP", x: 0.5, y: 0.70, color: "#8b5cf6" },
      { id: "SWIFT", label: "SWIFT", x: 0.5, y: 0.30, color: "#8b5cf6" }
    ];
    const links = [["SAT", "6G"], ["SAT", "5G"], ["SAT", "SWIFT"], ["6G", "WIFI"], ["5G", "BT"], ["WIFI", "IR"], ["BT", "ETH"], ["IR", "CORE"], ["ETH", "CORE"], ["6G", "CORE"], ["5G", "CORE"], ["SWIFT", "CORE"], ["CORE", "NIP"], ["NIP", "IR"], ["NIP", "ETH"]];
    const packets = [];
    const map = {};
    nodes.forEach(n => { map[n.id] = n; });

    function size() {
      const r = canvas.getBoundingClientRect();
      w = r.width || 800; h = r.height || 300;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    const onResize = () => size();
    window.addEventListener("resize", onResize);

    const P = n => ({ x: n.x * w, y: n.y * h });

    function spawn() {
      const l = links[Math.floor(Math.random() * links.length)];
      packets.push({ a: l[0], b: l[1], t: 0, speed: 0.012 + Math.random() * 0.018, size: 1.6 + Math.random() * 1.8 });
      if (packets.length > 26) packets.shift();
    }

    function draw() {
      frame++;
      ctx.clearRect(0, 0, w, h);

      const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
      g.addColorStop(0, "rgba(10,30,48,.9)");
      g.addColorStop(1, "rgba(3,8,15,.98)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(34,211,165,.10)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 42) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 42) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

      links.forEach(([a, b]) => {
        const A = P(map[a]), B = P(map[b]);
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y);
        ctx.strokeStyle = "rgba(110,240,200,.18)"; ctx.lineWidth = 1; ctx.stroke();
      });

      const sat = P(map.SAT);
      for (let i = 0; i < 3; i++) {
        const r = 34 + i * 18 + Math.sin(frame / 40 + i) * 4;
        ctx.beginPath(); ctx.arc(sat.x, sat.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(232,182,76," + (0.20 - i * 0.05) + ")"; ctx.lineWidth = 1; ctx.stroke();
      }

      packets.forEach(p => {
        p.t += p.speed;
        if (p.t >= 1) p.t = 0;
        const A = P(map[p.a]), B = P(map[p.b]);
        const x = A.x + (B.x - A.x) * p.t, y = A.y + (B.y - A.y) * p.t;
        const grd = ctx.createRadialGradient(x, y, 0, x, y, 9);
        grd.addColorStop(0, "rgba(110,240,200,.95)");
        grd.addColorStop(1, "rgba(110,240,200,0)");
        ctx.fillStyle = grd;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#d8fff4";
        ctx.beginPath(); ctx.arc(x, y, p.size, 0, Math.PI * 2); ctx.fill();
      });

      nodes.forEach(n => {
        const p = P(n);
        const pulse = 1 + Math.sin(frame / 18 + p.x) * 0.14;
        ctx.beginPath(); ctx.arc(p.x, p.y, 15 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(6,20,32,.92)"; ctx.fill();
        ctx.strokeStyle = n.color; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = n.color; ctx.shadowColor = n.color; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0;
        ctx.font = "600 8.5px JetBrains Mono, monospace";
        ctx.fillStyle = "rgba(200,230,255,.72)"; ctx.textAlign = "center";
        ctx.fillText(n.label, p.x, p.y + 27);
      });

      if (frame % 22 === 0) spawn();
      raf = requestAnimationFrame(draw);
    }
    draw();

    const feedLines = [
      ["ok", "SAT-001 uplink stable · 842 Mbps · vacuum orbit locked"],
      ["", "NIP switch handshake · session NIP-" + Math.random().toString(36).slice(2, 10).toUpperCase()],
      ["ok", "6G-001 packet burst acknowledged · latency 1.8 ms"],
      ["", "Bluetooth beacon sync · 12 devices authenticated"],
      ["ok", "Ethernet backbone · core banking replication complete"],
      ["warn", "Infrared relay re-calibrated · signal nominal"],
      ["", "SWIFT MT103 gateway · outbound queue drained"],
      ["ok", "Settlement engine · 5 currency ledgers reconciled"]
    ];
    let fi = 0;
    const feedTimer = setInterval(() => {
      if (!document.body.contains(canvas)) { clearInterval(feedTimer); return; }
      if (!feedEl) return;
      const item = feedLines[fi++ % feedLines.length];
      const row = document.createElement("div");
      row.innerHTML = '<span class="t">' + new Date().toLocaleTimeString("en-GB") + "</span> " +
        '<span class="' + item[0] + '">' + item[1] + "</span>";
      feedEl.prepend(row);
      while (feedEl.children.length > 8) feedEl.lastChild.remove();
    }, 1400);

    GP.terminalStop = function () {
      if (raf) cancelAnimationFrame(raf);
      clearInterval(feedTimer);
      window.removeEventListener("resize", onResize);
      GP.terminalStop = null;
    };
  };

  /* ------------------------------------------------------------------ */
  /* Delegated events                                                   */
  /* ------------------------------------------------------------------ */
  document.addEventListener("click", function (e) {
    const t = e.target.closest("[data-act]");
    if (!t) return;
    if (t.tagName === "A" && t.getAttribute("href") === "#") e.preventDefault();
    GP.act(t.dataset.act, t, e);
  });

  document.addEventListener("submit", function (e) {
    const f = e.target.closest("[data-form]");
    if (!f) return;
    e.preventDefault();
    const fn = GP.actions["form:" + f.dataset.form];
    if (!fn) return;
    try { fn(f); } catch (err) { console.error(err); GP.toast(err.message || "Submission failed", "err"); }
  });

  GP.actions.tab = function (el) {
    const wrap = el.closest(".tabs");
    if (wrap) wrap.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t === el));
    const target = el.dataset.tab;
    document.querySelectorAll("[data-tabpane]").forEach(p => p.classList.toggle("hidden", p.dataset.tabpane !== target));
  };

  GP.startTrading();
})();
