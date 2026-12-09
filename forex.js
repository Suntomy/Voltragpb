/* ============================================================================
   GLOBAL PILGRIM FOREX & CAPITAL MARKETS — terminal engine
   forex.js — quotes, chart, order routing, positions, robot, signals, funding
   ============================================================================ */
(function (w, d) {
  "use strict";

  /* ------------------------------ state ------------------------------ */
  var KEY = "gp_forex_v1";
  var INSTRUMENTS = [
    { sym: "EURUSD", name: "Euro / US Dollar", px: 1.0842, pip: 0.0001, digits: 5, cls: "fx", lot: 100000 },
    { sym: "GBPUSD", name: "Sterling / US Dollar", px: 1.2714, pip: 0.0001, digits: 5, cls: "fx", lot: 100000 },
    { sym: "USDJPY", name: "Dollar / Yen", px: 156.32, pip: 0.01, digits: 3, cls: "fx", lot: 100000 },
    { sym: "USDNGN", name: "Dollar / Naira", px: 1550.4, pip: 0.1, digits: 2, cls: "fx", lot: 100000 },
    { sym: "GBPJPY", name: "Sterling / Yen", px: 198.74, pip: 0.01, digits: 3, cls: "fx", lot: 100000 },
    { sym: "AUDUSD", name: "Aussie / US Dollar", px: 0.6612, pip: 0.0001, digits: 5, cls: "fx", lot: 100000 },
    { sym: "USDCAD", name: "Dollar / Loonie", px: 1.3688, pip: 0.0001, digits: 5, cls: "fx", lot: 100000 },
    { sym: "USDCHF", name: "Dollar / Franc", px: 0.8942, pip: 0.0001, digits: 5, cls: "fx", lot: 100000 },
    { sym: "XAUUSD", name: "Gold / US Dollar", px: 2384.4, pip: 0.1, digits: 2, cls: "metal", lot: 100 },
    { sym: "XAGUSD", name: "Silver / US Dollar", px: 28.42, pip: 0.01, digits: 3, cls: "metal", lot: 5000 },
    { sym: "BTCUSD", name: "Bitcoin / US Dollar", px: 68420.55, pip: 1, digits: 2, cls: "crypto", lot: 1 },
    { sym: "ETHUSD", name: "Ethereum / US Dollar", px: 3542.18, pip: 0.1, digits: 2, cls: "crypto", lot: 10 },
    { sym: "SOLUSD", name: "Solana / US Dollar", px: 168.42, pip: 0.01, digits: 2, cls: "crypto", lot: 100 },
    { sym: "XRPUSD", name: "XRP / US Dollar", px: 0.5241, pip: 0.0001, digits: 4, cls: "crypto", lot: 10000 },
    { sym: "US30", name: "Dow Jones 30", px: 39124.6, pip: 1, digits: 1, cls: "index", lot: 10 },
    { sym: "NAS100", name: "Nasdaq 100", px: 18244.3, pip: 1, digits: 1, cls: "index", lot: 10 },
    { sym: "UK100", name: "FTSE 100", px: 8214.7, pip: 1, digits: 1, cls: "index", lot: 10 },
    { sym: "NGX30", name: "NGX 30 Index", px: 2418.9, pip: 0.1, digits: 1, cls: "index", lot: 10 }
  ];

  var S = load();

  function load() {
    var base = {
      balance: 250000,
      equity: 250000,
      profitBalance: 0,
      realised: 0,
      commission: 0,
      swap: 0,
      domicile: 10000,
      positions: [],
      history: [],
      signals: [],
      robot: false,
      selected: "EURUSD",
      side: "buy",
      tf: "M15",
      prices: {},
      historySeries: {}
    };
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var saved = JSON.parse(raw);
        Object.keys(saved).forEach(function (k) { base[k] = saved[k]; });
      }
    } catch (e) { /* ignore */ }
    INSTRUMENTS.forEach(function (i) {
      if (typeof base.prices[i.sym] !== "number") base.prices[i.sym] = i.px;
      if (!base.historySeries[i.sym]) {
        base.historySeries[i.sym] = seedSeries(i.px, i.pip, 90);
      }
    });
    return base;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* quota */ }
  }

  function seedSeries(px, pip, n) {
    var out = [], v = px;
    for (var i = 0; i < n; i++) {
      v += (Math.random() - 0.49) * pip * 22;
      out.push(+v.toFixed(6));
    }
    out[n - 1] = px;
    return out;
  }

  /* ------------------------------ helpers ------------------------------ */
  function $(id) { return d.getElementById(id); }
  function money(n, cur) {
    var sym = cur === "NGN" ? "₦" : cur === "GBP" ? "£" : cur === "EUR" ? "€" : "$";
    return sym + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function num(n, dg) { return Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: dg, maximumFractionDigits: dg }); }
  function inst(sym) { for (var i = 0; i < INSTRUMENTS.length; i++) if (INSTRUMENTS[i].sym === sym) return INSTRUMENTS[i]; return INSTRUMENTS[0]; }
  function time() { return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
  function stamp() { var n = new Date(); return n.toLocaleDateString("en-GB") + " " + n.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }); }

  function toast(msg, kind) {
    var host = $("fxToast");
    if (!host) return;
    var el = d.createElement("div");
    el.className = "fx-toast " + (kind || "");
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(function () { el.style.opacity = "0"; el.style.transition = ".3s"; }, 3200);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3600);
  }

  /* ------------------------------ clock ------------------------------ */
  function tickClock() {
    var c = $("fxClock");
    if (c) c.textContent = new Date().toLocaleTimeString("en-GB", { hour12: false });
  }
  setInterval(tickClock, 1000);
  tickClock();

  /* ------------------------------ market watch ------------------------------ */
  function renderMarketWatch() {
    var host = $("fxMarketWatch");
    if (!host) return;
    var html = "";
    INSTRUMENTS.forEach(function (i) {
      var p = S.prices[i.sym];
      var series = S.historySeries[i.sym];
      var prev = series.length > 1 ? series[series.length - 2] : p;
      var chg = ((p - prev) / prev) * 100;
      var cls = chg > 0.0001 ? "up" : chg < -0.0001 ? "down" : "flat";
      var arrow = chg > 0.0001 ? "▲" : chg < -0.0001 ? "▼" : "•";
      html += '<div class="fx-mw-row' + (i.sym === S.selected ? " on" : "") + '" data-sym="' + i.sym + '">' +
        '<div class="fx-mw-sym">' + i.sym + "<small>" + i.name + "</small></div>" +
        '<div class="fx-mw-px">' + num(p, i.digits) + "</div>" +
        '<div class="fx-mw-ch ' + cls + '">' + arrow + " " + Math.abs(chg).toFixed(2) + "%</div>" +
        "</div>";
    });
    host.innerHTML = html;
    var cnt = $("fxMwCount");
    if (cnt) cnt.textContent = INSTRUMENTS.length + " symbols";
  }

  d.addEventListener("click", function (ev) {
    var row = ev.target.closest ? ev.target.closest(".fx-mw-row") : null;
    if (!row) return;
    S.selected = row.getAttribute("data-sym");
    save();
    renderMarketWatch();
    renderChart();
    renderQuote();
    var sel = $("fxOrderSymbol");
    if (sel) sel.value = S.selected;
    var os = $("fxOrderSym");
    if (os) os.textContent = S.selected;
    var cs = $("fxChartSym");
    if (cs) cs.innerHTML = S.selected + "<small>" + inst(S.selected).name + "</small>";
  });

  /* ------------------------------ quote ------------------------------ */
  function renderQuote() {
    var i = inst(S.selected);
    var p = S.prices[i.sym];
    var spread = i.pip * (i.cls === "crypto" ? 30 : i.cls === "index" ? 12 : 8);
    var bid = p - spread / 2, ask = p + spread / 2;
    var series = S.historySeries[i.sym];
    var first = series[0];
    var chg = ((p - first) / first) * 100;
    var b = $("fxBid"), a = $("fxAsk"), sp = $("fxSpread"), ch = $("fxChange");
    if (b) b.textContent = num(bid, i.digits);
    if (a) a.textContent = num(ask, i.digits);
    if (sp) sp.textContent = (spread / i.pip).toFixed(1) + " pips";
    if (ch) {
      ch.textContent = (chg >= 0 ? "+" : "") + chg.toFixed(2) + "%";
      ch.className = chg >= 0 ? "up" : "down";
    }
    var contract = $("fxContract");
    if (contract) contract.textContent = num(i.lot, 0);
    updateTicket();
  }

  /* ------------------------------ chart ------------------------------ */
  var canvas = $("fxChart");
  var ctx = canvas ? canvas.getContext("2d") : null;

  function sizeCanvas() {
    if (!canvas) return;
    var dpr = w.devicePixelRatio || 1;
    var rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(320, rect.width) * dpr;
    canvas.height = Math.max(180, rect.height) * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function renderChart() {
    if (!ctx) return;
    sizeCanvas();
    var W = canvas.width / (w.devicePixelRatio || 1);
    var H = canvas.height / (w.devicePixelRatio || 1);
    ctx.clearRect(0, 0, W, H);

    var i = inst(S.selected);
    var series = S.historySeries[i.sym].slice(-60);
    var padL = 8, padR = 66, padT = 14, padB = 22;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var min = Math.min.apply(null, series), max = Math.max.apply(null, series);
    if (max === min) { max += i.pip; min -= i.pip; }
    var range = max - min;
    var X = function (k) { return padL + (k / (series.length - 1)) * plotW; };
    var Y = function (v) { return padT + (1 - (v - min) / range) * plotH; };

    // grid
    ctx.strokeStyle = "#131e31";
    ctx.lineWidth = 1;
    for (var g = 0; g <= 4; g++) {
      var y = padT + (plotH / 4) * g;
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
      ctx.fillStyle = "#5f6f8e";
      ctx.font = "10px 'JetBrains Mono', monospace";
      ctx.textAlign = "left";
      ctx.fillText(num(max - (range / 4) * g, i.digits), W - padR + 6, y + 3);
    }

    // area
    var up = series[series.length - 1] >= series[0];
    var line = up ? "#16c784" : "#ea3943";
    var grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    grad.addColorStop(0, up ? "rgba(22,199,132,.22)" : "rgba(234,57,67,.22)");
    grad.addColorStop(1, "rgba(0,0,0,0)");

    ctx.beginPath();
    ctx.moveTo(X(0), Y(series[0]));
    for (var k = 1; k < series.length; k++) ctx.lineTo(X(k), Y(series[k]));
    ctx.lineTo(X(series.length - 1), padT + plotH);
    ctx.lineTo(X(0), padT + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(X(0), Y(series[0]));
    for (var j = 1; j < series.length; j++) ctx.lineTo(X(j), Y(series[j]));
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // last price marker
    var lx = X(series.length - 1), ly = Y(series[series.length - 1]);
    ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = line; ctx.fill();
    ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.strokeStyle = up ? "rgba(22,199,132,.35)" : "rgba(234,57,67,.35)";
    ctx.lineWidth = 1; ctx.stroke();

    // price tag
    ctx.fillStyle = line;
    ctx.fillRect(W - padR + 2, ly - 8, padR - 6, 16);
    ctx.fillStyle = "#05080f";
    ctx.font = "bold 9.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(num(series[series.length - 1], i.digits), W - padR / 2 + 1, ly + 3.5);

    // time axis
    ctx.fillStyle = "#3f4d68";
    ctx.font = "9.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    for (var t = 0; t < 5; t++) {
      var idx = Math.round((series.length - 1) * (t / 4));
      ctx.fillText(S.tf, padL + (plotW / 4) * t, H - 6);
    }
  }

  var tfs = $("fxTimeframes");
  if (tfs) {
    tfs.addEventListener("click", function (ev) {
      var b = ev.target.closest(".fx-tf");
      if (!b) return;
      S.tf = b.getAttribute("data-tf");
      save();
      Array.prototype.forEach.call(tfs.querySelectorAll(".fx-tf"), function (x) { x.classList.toggle("on", x === b); });
      renderChart();
    });
  }

  /* ------------------------------ order ticket ------------------------------ */
  var selEl = $("fxOrderSymbol");
  if (selEl) {
    selEl.innerHTML = INSTRUMENTS.map(function (i) { return '<option value="' + i.sym + '">' + i.sym + " — " + i.name + "</option>"; }).join("");
    selEl.value = S.selected;
    selEl.addEventListener("change", function () {
      S.selected = selEl.value; save();
      renderMarketWatch(); renderChart(); renderQuote();
      var cs = $("fxChartSym"); if (cs) cs.innerHTML = S.selected + "<small>" + inst(S.selected).name + "</small>";
      var os = $("fxOrderSym"); if (os) os.textContent = S.selected;
    });
  }

  function setSide(side) {
    S.side = side; save();
    var buy = $("fxSideBuy"), sell = $("fxSideSell"), btn = $("fxPlaceOrder");
    if (buy) buy.classList.toggle("on", side === "buy");
    if (sell) sell.classList.toggle("on", side === "sell");
    if (btn) {
      btn.textContent = side === "buy" ? "Place Buy Order" : "Place Sell Order";
      btn.classList.toggle("sell", side === "sell");
    }
  }

  var sb = $("fxSideBuy"), ss = $("fxSideSell");
  if (sb) sb.addEventListener("click", function () { setSide("buy"); });
  if (ss) ss.addEventListener("click", function () { setSide("sell"); });

  function ticketValues() {
    var i = inst(S.selected);
    var lots = Math.max(0.01, Number(($("fxLots") || {}).value) || 0.1);
    var notional = lots * i.lot * S.prices[i.sym];
    var margin = notional / 500;
    var commission = lots * (i.cls === "crypto" ? 6 : i.cls === "index" ? 4 : 3.5);
    return { i: i, lots: lots, notional: notional, margin: margin, commission: commission };
  }

  function updateTicket() {
    var t = ticketValues();
    var rm = $("fxReqMargin"), cm = $("fxCommission");
    if (rm) rm.textContent = money(t.margin);
    if (cm) cm.textContent = money(t.commission);
  }

  ["fxLots", "fxSL", "fxTP"].forEach(function (id) {
    var el = $(id);
    if (el) el.addEventListener("input", updateTicket);
  });

  /* ------------------------------ positions ------------------------------ */
  function currentPrice(pos) { return S.prices[pos.sym]; }

  function posPL(pos) {
    var i = inst(pos.sym);
    var diff = currentPrice(pos) - pos.open;
    if (pos.side === "sell") diff = -diff;
    var units = pos.lots * i.lot;
    var pl = diff * units;
    if (i.sym === "USDJPY" || i.sym === "GBPJPY") pl = pl / currentPrice(pos);
    return pl;
  }

  function renderPositions() {
    var body = $("fxPosBody");
    if (!body) return;
    if (!S.positions.length) {
      body.innerHTML = '<tr><td colspan="7" class="fx-empty">No open positions. Place an order from the ticket.</td></tr>';
    } else {
      body.innerHTML = S.positions.map(function (p) {
        var i = inst(p.sym);
        var pl = posPL(p);
        return '<tr data-id="' + p.id + '">' +
          '<td class="t-sym">' + p.sym + "</td>" +
          '<td class="' + (p.side === "buy" ? "t-buy" : "t-sell") + '">' + p.side.toUpperCase() + "</td>" +
          "<td>" + p.lots.toFixed(2) + "</td>" +
          "<td>" + num(p.open, i.digits) + "</td>" +
          "<td>" + num(currentPrice(p), i.digits) + "</td>" +
          '<td class="' + (pl >= 0 ? "up" : "down") + '">' + (pl >= 0 ? "+" : "") + money(pl) + "</td>" +
          '<td><button data-close="' + p.id + '">Close</button></td>' +
          "</tr>";
      }).join("");
    }
    var c = $("fxPosCount");
    if (c) c.textContent = S.positions.length + " open";
  }

  function renderHistory() {
    var body = $("fxHistBody");
    if (!body) return;
    if (!S.history.length) {
      body.innerHTML = '<tr><td colspan="7" class="fx-empty">No closed trades yet.</td></tr>';
    } else {
      body.innerHTML = S.history.slice(0, 40).map(function (h) {
        return "<tr>" +
          "<td>" + h.at + "</td>" +
          '<td class="t-sym">' + h.sym + "</td>" +
          '<td class="' + (h.side === "buy" ? "t-buy" : "t-sell") + '">' + h.side.toUpperCase() + "</td>" +
          "<td>" + h.lots.toFixed(2) + "</td>" +
          "<td>" + h.open + "</td>" +
          "<td>" + h.close + "</td>" +
          '<td class="' + (h.pl >= 0 ? "up" : "down") + '">' + (h.pl >= 0 ? "+" : "") + money(h.pl) + "</td>" +
          "</tr>";
      }).join("");
    }
    var c = $("fxHistCount");
    if (c) c.textContent = S.history.length + " closed";
  }

  function renderAccount() {
    var floating = S.positions.reduce(function (a, p) { return a + posPL(p); }, 0);
    var margin = S.positions.reduce(function (a, p) {
      var i = inst(p.sym);
      return a + (p.lots * i.lot * p.open) / 500;
    }, 0);
    var equity = S.balance + floating;
    var free = equity - margin;

    var eq = $("fxEquity"), bal = $("fxBalance"), fm = $("fxFree"), mg = $("fxMargin"), fl = $("fxFloat");
    if (eq) eq.textContent = money(equity);
    if (bal) bal.textContent = money(S.balance);
    if (fm) fm.textContent = money(free);
    if (mg) mg.textContent = money(margin);
    if (fl) {
      fl.textContent = (floating >= 0 ? "+" : "") + money(floating);
      fl.className = floating >= 0 ? "pos" : "neg";
    }
    var t1 = $("fxTblBal1"), t2 = $("fxTblBal2");
    if (t1) t1.textContent = money(S.balance);
    if (t2) t2.textContent = money(S.balance * 0.4);
    var dom = $("fxDomicile");
    if (dom) dom.textContent = money(S.domicile);
    var re = $("fxRealised"), cp = $("fxCommPaid"), sw = $("fxSwap"), pb = $("fxProfitBal"), mb = $("fxMainBal");
    if (re) re.textContent = (S.realised >= 0 ? "+" : "") + money(S.realised);
    if (cp) cp.textContent = money(S.commission);
    if (sw) sw.textContent = money(S.swap);
    if (pb) pb.textContent = money(S.profitBalance);
    if (mb) mb.textContent = money(S.balance);
  }

  /* ------------------------------ order execution ------------------------------ */
  function placeOrder() {
    var t = ticketValues();
    if (t.margin > S.balance) { toast("Insufficient margin. Reduce volume or fund the account.", "bad"); return; }
    var i = t.i;
    var spread = i.pip * (i.cls === "crypto" ? 30 : i.cls === "index" ? 12 : 8);
    var px = S.side === "buy" ? S.prices[i.sym] + spread / 2 : S.prices[i.sym] - spread / 2;
    var pos = {
      id: "P" + Date.now().toString(36).toUpperCase(),
      sym: i.sym,
      side: S.side,
      lots: t.lots,
      open: px,
      sl: Number(($("fxSL") || {}).value) || null,
      tp: Number(($("fxTP") || {}).value) || null,
      at: stamp()
    };
    S.positions.unshift(pos);
    S.balance -= t.commission;
    S.commission += t.commission;
    save();
    renderPositions(); renderAccount();
    toast((pos.side === "buy" ? "Buy" : "Sell") + " " + pos.lots.toFixed(2) + " lots " + pos.sym + " @ " + num(px, i.digits), "ok");
    pushSignal(pos.sym, pos.side === "buy" ? "buy" : "sell", "Order filled at " + num(px, i.digits) + " · " + pos.lots.toFixed(2) + " lots");
  }

  var placeBtn = $("fxPlaceOrder");
  if (placeBtn) placeBtn.addEventListener("click", placeOrder);

  d.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest("[data-close]") : null;
    if (!btn) return;
    closePosition(btn.getAttribute("data-close"));
  });

  function closePosition(id) {
    var idx = -1;
    for (var k = 0; k < S.positions.length; k++) if (S.positions[k].id === id) { idx = k; break; }
    if (idx < 0) return;
    var p = S.positions[idx];
    var i = inst(p.sym);
    var pl = posPL(p);
    var closePx = currentPrice(p);
    S.positions.splice(idx, 1);
    S.balance += pl;
    S.realised += pl;
    if (pl > 0) S.profitBalance += pl;
    S.history.unshift({
      at: stamp(), sym: p.sym, side: p.side, lots: p.lots,
      open: num(p.open, i.digits), close: num(closePx, i.digits), pl: +pl.toFixed(2)
    });
    save();
    renderPositions(); renderHistory(); renderAccount();
    toast("Position closed · P/L " + (pl >= 0 ? "+" : "") + money(pl), pl >= 0 ? "ok" : "bad");
    pushSignal(p.sym, pl >= 0 ? "buy" : "sell", "Position closed · realised " + (pl >= 0 ? "+" : "") + money(pl));
  }

  /* ------------------------------ signals ------------------------------ */
  function pushSignal(sym, kind, text) {
    S.signals.unshift({ sym: sym, kind: kind, text: text, at: time() });
    if (S.signals.length > 40) S.signals.length = 40;
    save();
    renderSignals();
  }

  function renderSignals() {
    var host = $("fxSignalFeed");
    if (!host) return;
    if (!S.signals.length) {
      host.innerHTML = '<div class="fx-empty">Awaiting Meta signal feed…</div>';
      return;
    }
    host.innerHTML = S.signals.map(function (s) {
      return '<div class="fx-sig ' + s.kind + '"><i></i><div><b>' + s.sym + "</b><span>" + s.text + "</span></div><time>" + s.at + "</time></div>";
    }).join("");
  }

  /* ------------------------------ robot ------------------------------ */
  var robotSwitch = $("fxRobotSwitch");
  if (robotSwitch) {
    robotSwitch.addEventListener("click", toggleRobot);
    robotSwitch.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleRobot(); } });
  }

  function toggleRobot() {
    S.robot = !S.robot;
    save();
    if (robotSwitch) {
      robotSwitch.classList.toggle("on", S.robot);
      robotSwitch.setAttribute("aria-checked", String(S.robot));
    }
    var st = $("fxRobotState"), ds = $("fxRobotDesc");
    if (st) st.textContent = S.robot ? "RUNNING" : "IDLE";
    if (ds) ds.textContent = S.robot ? "Scanning 18 instruments · trend following" : "6-second cycle · trend following";
    toast(S.robot ? "Pilgrim robot engaged — auto-trading active." : "Pilgrim robot disengaged.", S.robot ? "ok" : "");
    if (S.robot) robotTick();
  }

  function robotTick() {
    if (!S.robot) return;
    // pick the strongest mover
    var best = null, bestScore = 0;
    INSTRUMENTS.forEach(function (i) {
      var ser = S.historySeries[i.sym];
      var a = ser[ser.length - 6] || ser[0];
      var b = ser[ser.length - 1];
      var score = (b - a) / a;
      if (Math.abs(score) > Math.abs(bestScore)) { bestScore = score; best = i; }
    });
    if (best) {
      var side = bestScore >= 0 ? "buy" : "sell";
      var lots = 0.05;
      var i = best;
      var spread = i.pip * (i.cls === "crypto" ? 30 : i.cls === "index" ? 12 : 8);
      var px = side === "buy" ? S.prices[i.sym] + spread / 2 : S.prices[i.sym] - spread / 2;
      var margin = (lots * i.lot * px) / 500;
      if (margin < S.balance && S.positions.length < 8) {
        S.positions.unshift({
          id: "R" + Date.now().toString(36).toUpperCase(),
          sym: i.sym, side: side, lots: lots, open: px, sl: null, tp: null, at: stamp(), robot: true
        });
        save();
        renderPositions(); renderAccount();
        pushSignal(i.sym, side, "Robot " + side + " · momentum " + (bestScore * 100).toFixed(2) + "%");
      }
    }
    // manage: close losing robot positions past threshold
    S.positions.slice().forEach(function (p) {
      if (!p.robot) return;
      var pl = posPL(p);
      if (pl < -S.balance * 0.02 || pl > S.balance * 0.03) closePosition(p.id);
    });
  }

  /* ------------------------------ funding & registration ------------------------------ */
  var fundBtn = $("fxFundBtn");
  if (fundBtn) {
    fundBtn.addEventListener("click", function () {
      var amt = Number(($("fxFundAmt") || {}).value);
      if (!isFinite(amt) || amt < 10) { toast("Minimum funding is $10.", "bad"); return; }
      S.domicile += amt;
      S.balance += amt;
      save();
      renderAccount();
      toast("Funded " + money(amt) + " to micro-dollar domicile from " + (($("fxFundSrc") || {}).value || "Global Pilgrim Bank") + ".", "ok");
      pushSignal("USD", "buy", "Domicile funded " + money(amt) + " via Global Pilgrim Bank");
    });
  }

  var regBtn = $("fxRegBtn");
  if (regBtn) {
    regBtn.addEventListener("click", function () {
      var name = (($("fxRegName") || {}).value || "").trim();
      var email = (($("fxRegEmail") || {}).value || "").trim();
      var bvn = (($("fxRegBvn") || {}).value || "").trim();
      if (name.length < 3) { toast("Enter the trader's full name.", "bad"); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("Enter a valid email address.", "bad"); return; }
      if (!/^\d{11}$/.test(bvn)) { toast("BVN must be 11 digits.", "bad"); return; }
      toast("Crypto trader registered · " + email + " · KYC pending review.", "ok");
      pushSignal("KYC", "buy", "Crypto trader registration submitted for " + name);
    });
  }

  /* ------------------------------ live loop ------------------------------ */
  function tick() {
    INSTRUMENTS.forEach(function (i) {
      var vol = i.cls === "crypto" ? 0.0016 : i.cls === "index" ? 0.0009 : 0.00045;
      var drift = (Math.random() - 0.5) * i.px * vol;
      var next = Math.max(i.px * 0.5, S.prices[i.sym] + drift);
      S.prices[i.sym] = +next.toFixed(i.digits + 1);
      var ser = S.historySeries[i.sym];
      ser.push(S.prices[i.sym]);
      if (ser.length > 160) ser.shift();
    });
    // random meta signal
    if (Math.random() < 0.35) {
      var pick = INSTRUMENTS[Math.floor(Math.random() * INSTRUMENTS.length)];
      var kind = Math.random() > 0.5 ? "buy" : "sell";
      pushSignal(pick.sym, kind, "Meta signal · " + (kind === "buy" ? "bullish" : "bearish") + " bias · target " + num(S.prices[pick.sym], pick.digits));
    }
    renderMarketWatch();
    renderQuote();
    renderChart();
    renderPositions();
    renderAccount();
    save();
  }

  setInterval(tick, 2000);
  setInterval(robotTick, 6000);

  /* ------------------------------ boot ------------------------------ */
  function boot() {
    setSide(S.side || "buy");
    renderMarketWatch();
    renderQuote();
    renderChart();
    renderPositions();
    renderHistory();
    renderAccount();
    renderSignals();
    if (S.robot && robotSwitch) {
      robotSwitch.classList.add("on");
      robotSwitch.setAttribute("aria-checked", "true");
      var st = $("fxRobotState"); if (st) st.textContent = "RUNNING";
    }
    if (!S.signals.length) {
      pushSignal("EURUSD", "buy", "Meta signal · bullish bias · target 1.0875");
      pushSignal("XAUUSD", "sell", "Meta signal · bearish bias · target 2372.00");
      pushSignal("BTCUSD", "buy", "Meta signal · momentum breakout · target 69,200");
    }
    w.addEventListener("resize", renderChart);
    setTimeout(tick, 600);
  }

  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", boot);
  else boot();

  w.GPForex = { state: function () { return S; }, tick: tick, placeOrder: placeOrder };
})(window, document);
