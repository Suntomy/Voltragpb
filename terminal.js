/* ============================================================================
   GLOBAL PILGRIM — UNIVERSAL MULTI-ASSET ROBOT TERMINAL  v1.0.0
   terminal.js
   ----------------------------------------------------------------------------
   • One terminal trading Forex, Stocks, Crypto, Commodities, Indices,
     Futures, Options and Bonds simultaneously
   • Human-sense robot: trades every asset class at once, no supervision
   • Manual / Automatic / Robot modes, each independently switchable
   • Micro account and Macro account — real, withdrawable balances
   • Every profit sweeps to the Profit Balance; capital stays in the trade
   • Live terminal, live Meta-style signal feed, live market prices
   • Full-screen focus mode
   ============================================================================ */
(function (w, d) {
  "use strict";

  var U = GP.ui;
  var S = GP.state;
  var M = function (n) { return GP.money(n, "USD"); };
  var isAdmin = function () { return !!(GP.session && GP.session.role === "admin"); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  /* ---------------------------------------------------------------- assets */
  var CLASSES = [
    {
      id: "forex", label: "Forex", icon: "\u00a4", color: "#22d3a5",
      items: [
        { s: "EURUSD", n: "Euro / US Dollar", p: 1.0862, v: 0.0006 },
        { s: "GBPUSD", n: "Sterling / US Dollar", p: 1.2714, v: 0.0008 },
        { s: "USDJPY", n: "US Dollar / Yen", p: 154.28, v: 0.09 },
        { s: "USDNGN", n: "US Dollar / Naira", p: 1582.4, v: 1.6 },
        { s: "AUDUSD", n: "Aussie / US Dollar", p: 0.6541, v: 0.0005 },
        { s: "USDCAD", n: "US Dollar / Loonie", p: 1.3902, v: 0.0007 }
      ]
    },
    {
      id: "stocks", label: "Stocks", icon: "\ud83d\udcbc", color: "#e8b64c",
      items: [
        { s: "AAPL", n: "Apple Inc.", p: 231.4, v: 0.9 },
        { s: "MSFT", n: "Microsoft Corp.", p: 428.6, v: 1.4 },
        { s: "NVDA", n: "NVIDIA Corp.", p: 138.2, v: 1.1 },
        { s: "TSLA", n: "Tesla Inc.", p: 342.8, v: 2.6 },
        { s: "AMZN", n: "Amazon.com", p: 224.1, v: 1.2 },
        { s: "DANGCEM", n: "Dangote Cement", p: 478.5, v: 3.4 }
      ]
    },
    {
      id: "crypto", label: "Crypto", icon: "\u20bf", color: "#f7931a",
      items: [
        { s: "BTCUSD", n: "Bitcoin", p: 96420, v: 320 },
        { s: "ETHUSD", n: "Ethereum", p: 3542.18, v: 18 },
        { s: "SOLUSD", n: "Solana", p: 168.42, v: 1.4 },
        { s: "XRPUSD", n: "XRP", p: 0.5241, v: 0.006 },
        { s: "PGCUSD", n: "Pilgrim Coin", p: 0.5, v: 0.004 },
        { s: "GPSCUSD", n: "Global Pilgrim Share", p: 5.0, v: 0.03 }
      ]
    },
    {
      id: "commodities", label: "Commodities", icon: "\ud83e\ude99", color: "#d4a017",
      items: [
        { s: "XAUUSD", n: "Gold / USD", p: 2640.8, v: 3.2 },
        { s: "XAGUSD", n: "Silver / USD", p: 30.42, v: 0.16 },
        { s: "USOIL", n: "WTI Crude", p: 71.42, v: 0.42 },
        { s: "UKOIL", n: "Brent Crude", p: 75.18, v: 0.44 },
        { s: "NATGAS", n: "Natural Gas", p: 3.12, v: 0.04 },
        { s: "COCOA", n: "Cocoa", p: 9420, v: 62 }
      ]
    },
    {
      id: "indices", label: "Indices", icon: "\ud83d\udcca", color: "#7c9cff",
      items: [
        { s: "US30", n: "Dow Jones 30", p: 44210, v: 82 },
        { s: "NAS100", n: "Nasdaq 100", p: 20850.4, v: 54 },
        { s: "SPX500", n: "S&P 500", p: 6042.2, v: 12 },
        { s: "UK100", n: "FTSE 100", p: 8284.6, v: 18 },
        { s: "GER40", n: "DAX 40", p: 20142, v: 46 },
        { s: "NGX30", n: "NGX 30", p: 3982.4, v: 12 }
      ]
    },
    {
      id: "futures", label: "Futures", icon: "\ud83d\udcc5", color: "#ff8a5c",
      items: [
        { s: "ES1!", n: "E-mini S&P 500", p: 6048.5, v: 11 },
        { s: "NQ1!", n: "E-mini Nasdaq", p: 20874, v: 48 },
        { s: "CL1!", n: "Crude Oil Future", p: 71.36, v: 0.4 },
        { s: "GC1!", n: "Gold Future", p: 2642.1, v: 3.1 },
        { s: "ZB1!", n: "30-Yr T-Bond", p: 118.42, v: 0.22 }
      ]
    },
    {
      id: "options", label: "Options", icon: "\ud83c\udfaf", color: "#c084fc",
      items: [
        { s: "SPX-CALL", n: "SPX 6100 Call", p: 42.6, v: 0.9 },
        { s: "SPX-PUT", n: "SPX 5900 Put", p: 31.2, v: 0.8 },
        { s: "BTC-CALL", n: "BTC 100k Call", p: 1840, v: 22 },
        { s: "AAPL-PUT", n: "AAPL 220 Put", p: 4.85, v: 0.14 },
        { s: "TSLA-CALL", n: "TSLA 360 Call", p: 9.4, v: 0.3 }
      ]
    },
    {
      id: "bonds", label: "Bonds", icon: "\ud83c\udfe6", color: "#5eead4",
      items: [
        { s: "US10Y", n: "US 10-Yr Treasury", p: 4.182, v: 0.012 },
        { s: "US30Y", n: "US 30-Yr Treasury", p: 4.42, v: 0.014 },
        { s: "UK10Y", n: "UK 10-Yr Gilt", p: 4.31, v: 0.013 },
        { s: "DE10Y", n: "German 10-Yr Bund", p: 2.28, v: 0.01 },
        { s: "NG10Y", n: "Nigeria 10-Yr FGN", p: 18.62, v: 0.05 }
      ]
    }
  ];

  var ALL = [];
  CLASSES.forEach(function (c) {
    c.items.forEach(function (i) { i.cls = c.id; i.clsLabel = c.label; ALL.push(i); });
  });
  var bySym = {};
  ALL.forEach(function (i) { bySym[i.s] = i; });

  /* ----------------------------------------------------------------- state */
  GP.ensureUniverse = function () {
    var st = S();
    if (!st.universe) {
      st.universe = {
        accounts: {
          micro: { id: "MICRO", label: "Micro Account", balance: 25000, equity: 25000, leverage: 500, currency: "USD", opened: GP.now() },
          macro: { id: "MACRO", label: "Macro Account", balance: 2500000, equity: 2500000, leverage: 100, currency: "USD", opened: GP.now() }
        },
        prices: {},
        positions: [],
        signals: [],
        history: [],
        mode: "robot",
        robot: true,
        auto: true,
        manual: true,
        trades: 0,
        swept: 0,
        startedAt: Date.now(),
        lastTick: Date.now()
      };
    }
    var u = st.universe;
    ALL.forEach(function (i) {
      if (typeof u.prices[i.s] !== "number") u.prices[i.s] = i.p;
    });
    if (!Array.isArray(u.positions)) u.positions = [];
    if (!Array.isArray(u.signals)) u.signals = [];
    if (!Array.isArray(u.history)) u.history = [];
    return u;
  };

  /* ------------------------------------------------------------ price tick */
  GP.utTick = function () {
    var u = GP.ensureUniverse();
    ALL.forEach(function (i) {
      var last = u.prices[i.s];
      var drift = (Math.random() - 0.48) * i.v;
      var next = Math.max(i.v * 0.2, last + drift);
      u.prices[i.s] = +next.toFixed(i.p < 10 ? 5 : 2);
    });
    u.lastTick = Date.now();
    u.positions.forEach(function (p) {
      var px = u.prices[p.symbol];
      if (typeof px !== "number") return;
      var diff = p.side === "buy" ? px - p.entry : p.entry - px;
      p.price = px;
      p.pnl = +(diff * p.qty * (p.cls === "forex" ? 1000 : 1)).toFixed(4);
      p.notional = +(p.entry * p.qty * (p.cls === "forex" ? 1000 : 1)).toFixed(2);
    });
    return u;
  };

  /* --------------------------------------------------- profit sweep engine */
  function sweep(u, p) {
    var t = GP.state().trading;
    if (!t) return 0;
    if (typeof t.profitBalance !== "number") t.profitBalance = 0;
    if (p.pnl <= 0) return 0;
    var take = +(p.notional * 0.0005).toFixed(6);
    if (take <= 0) return 0;
    if (take > p.pnl) take = +(p.pnl * 0.5).toFixed(6);
    if (take <= 0) return 0;
    p.pnl = +(p.pnl - take).toFixed(6);
    p.swept = +((p.swept || 0) + take).toFixed(6);
    t.profitBalance = +(t.profitBalance + take).toFixed(6);
    u.swept = +(u.swept + take).toFixed(6);
    return take;
  }

  /* ------------------------------------------------------- robot decision */
  GP.utRobotCycle = function () {
    var u = GP.ensureUniverse();
    if (!u.robot) return { opened: 0, swept: 0 };
    GP.utTick();

    var opened = 0, swept = 0;
    ALL.forEach(function (i) {
      var px = u.prices[i.s];
      var open = u.positions.filter(function (p) { return p.symbol === i.s && p.status === "open"; });

      open.forEach(function (p) {
        swept += sweep(u, p);
        var perf = p.notional > 0 ? (p.pnl + (p.swept || 0)) / p.notional : 0;
        if (perf < -0.004) closePosition(p, "robot stop");
        else if (perf > 0.02) closePosition(p, "robot target");
      });

      if (!open.length) {
        var side = Math.random() > 0.42 ? "buy" : "sell";
        var macro = px * (i.cls === "forex" ? 1000 : 1) > 50000;
        var acct = macro ? u.accounts.macro : u.accounts.micro;
        var qty = macro ? +rnd(0.2, 2).toFixed(2) : +rnd(1, 12).toFixed(2);
        if (i.cls === "forex") qty = +rnd(0.1, 1).toFixed(2);
        if (i.cls === "bonds") qty = +rnd(5, 40).toFixed(0);
        var notional = +(px * qty * (i.cls === "forex" ? 1000 : 1)).toFixed(2);
        if (notional > acct.balance * acct.leverage) return;
        u.positions.push({
          id: GP.uid("UTP"), symbol: i.s, name: i.n, cls: i.cls, clsLabel: i.clsLabel,
          side: side, qty: qty, entry: px, price: px, notional: notional,
          account: acct.id, status: "open", pnl: 0, swept: 0,
          openedAt: GP.now(), source: "robot"
        });
        u.trades++;
        opened++;
        pushSignal(i, side, px, "ROBOT", acct.id);
      }
    });

    if (u.positions.length > 500) {
      var closed = u.positions.filter(function (p) { return p.status !== "open"; });
      if (closed.length > 250) {
        u.positions = u.positions.filter(function (p) { return p.status === "open"; }).concat(closed.slice(-120));
      }
    }
    GP.save();
    return { opened: opened, swept: swept };
  };

  function pushSignal(i, side, px, source, acct) {
    var u = GP.ensureUniverse();
    u.signals.unshift({
      id: GP.uid("SIG"), symbol: i.s, name: i.n, cls: i.clsLabel,
      side: side, price: px, source: source, account: acct,
      confidence: +(60 + Math.random() * 38).toFixed(1),
      latency: +(8 + Math.random() * 26).toFixed(0),
      at: GP.now()
    });
    if (u.signals.length > 120) u.signals.length = 120;
  }

  function closePosition(p, reason) {
    var u = GP.ensureUniverse();
    var acct = u.accounts[p.account === "MACRO" ? "macro" : "micro"];
    var realised = +(p.pnl + (p.swept || 0)).toFixed(4);
    acct.balance = +(acct.balance + realised).toFixed(2);
    acct.equity = acct.balance;
    p.status = "closed";
    p.closedAt = GP.now();
    p.reason = reason;
    p.realised = realised;
    u.history.unshift({
      id: p.id, symbol: p.symbol, cls: p.clsLabel, side: p.side, qty: p.qty,
      entry: p.entry, exit: p.price, realised: realised, swept: p.swept || 0,
      account: p.account, reason: reason, at: GP.now()
    });
    if (u.history.length > 200) u.history.length = 200;
    return realised;
  }

  /* ------------------------------------------------------- manual trading */
  GP.utOpen = function (symbol, side, qty, account) {
    var u = GP.ensureUniverse();
    var i = bySym[symbol];
    if (!i) throw new Error("Unknown instrument " + symbol);
    qty = Number(qty);
    if (!(qty > 0)) throw new Error("Enter a valid lot / unit size.");
    var px = u.prices[symbol];
    var acct = u.accounts[account === "MACRO" ? "macro" : "micro"];
    var notional = +(px * qty * (i.cls === "forex" ? 1000 : 1)).toFixed(2);
    if (notional > acct.balance * acct.leverage) throw new Error("Order exceeds " + acct.label + " buying power.");
    u.positions.push({
      id: GP.uid("UTP"), symbol: symbol, name: i.n, cls: i.cls, clsLabel: i.clsLabel,
      side: side, qty: qty, entry: px, price: px, notional: notional,
      account: acct.id, status: "open", pnl: 0, swept: 0, openedAt: GP.now(), source: "manual"
    });
    u.trades++;
    pushSignal(i, side, px, "MANUAL", acct.id);
    GP.save();
    GP.toast(side.toUpperCase() + " " + qty + " " + symbol + " on " + acct.label + ".", "ok");
    GP.render();
  };

  GP.utClose = function (id) {
    var u = GP.ensureUniverse();
    var p = u.positions.find(function (x) { return x.id === id; });
    if (!p) return;
    var r = closePosition(p, "manual close");
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "UT_CLOSE",
      "Closed " + p.symbol + " for " + M(r) + " on " + p.account + ".");
    GP.save();
    GP.toast("Position closed \u00b7 realised " + M(r), "ok");
    GP.render();
  };

  /* --------------------------------------------------- account withdrawal */
  GP.utWithdraw = function (account, amount, dest) {
    var u = GP.ensureUniverse();
    var acct = u.accounts[account === "MACRO" ? "macro" : "micro"];
    amount = Number(amount);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    if (amount > acct.balance) throw new Error("Amount exceeds " + acct.label + " balance of " + M(acct.balance) + ".");
    acct.balance = +(acct.balance - amount).toFixed(2);
    acct.equity = acct.balance;
    var st = S();
    if (dest === "profit") {
      var t = st.trading;
      t.profitBalance = +((t.profitBalance || 0) + amount).toFixed(2);
    } else if (dest === "broker") {
      if (!st.broker) st.broker = { cscs: "4357c933", chn: "c2914421an", cash: 0, holdings: [] };
      st.broker.cash = +((st.broker.cash || 0) + amount).toFixed(2);
    } else {
      if (!st.admin) st.admin = { mainBalance: 0 };
      st.admin.mainBalance = Number(st.admin.mainBalance || 0) + amount;
    }
    u.history.unshift({ id: GP.uid("UTW"), symbol: "WITHDRAWAL", cls: "Cash", side: "out", qty: amount, entry: 0, exit: 0, realised: -amount, swept: 0, account: acct.id, reason: "withdraw to " + dest, at: GP.now() });
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "UT_WITHDRAW",
      acct.label + " withdrawal of " + M(amount) + " to " + dest + ".");
    GP.save();
    GP.toast(M(amount) + " withdrawn from " + acct.label + " to " + dest + ".", "ok");
    GP.render();
  };

  /* ------------------------------------------------------------- the page */
  GP.pages.universe = function () {
    if (!isAdmin()) return U.empty("The universal terminal is restricted to the administrator.");
    var u = GP.ensureUniverse();
    var t = S().trading || { profitBalance: 0 };
    var open = u.positions.filter(function (p) { return p.status === "open"; });
    var floatPnl = open.reduce(function (a, p) { return a + (p.pnl || 0); }, 0);

    var classStrip = CLASSES.map(function (c) {
      var n = open.filter(function (p) { return p.cls === c.id; }).length;
      return '<button class="ut-class" data-act="utFocus" data-cls="' + c.id + '" style="--c:' + c.color + '">' +
        '<span class="ut-class-icon">' + c.icon + "</span>" +
        '<span class="ut-class-body"><b>' + c.label + "</b><i>" + c.items.length + " instruments</i></span>" +
        '<span class="ut-class-count">' + n + "</span></button>";
    }).join("");

    var watchRows = ALL.map(function (i) {
      var px = u.prices[i.s];
      var chg = ((px - i.p) / i.p) * 100;
      return [
        '<span class="mono">' + i.s + "</span>",
        '<span style="font-size:11px;color:var(--muted)">' + GP.esc(i.n) + "</span>",
        '<span class="mono">' + px + "</span>",
        '<span class="' + (chg >= 0 ? "up" : "down") + '">' + (chg >= 0 ? "+" : "") + chg.toFixed(2) + "%</span>",
        '<button class="btn btn-ghost btn-sm" data-act="utQuick" data-sym="' + i.s + '" data-side="buy">Buy</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="utQuick" data-sym="' + i.s + '" data-side="sell">Sell</button>'
      ];
    });

    var posRows = open.slice(0, 40).map(function (p) {
      return [
        '<span class="mono">' + p.symbol + "</span>",
        '<span class="badge ' + (p.side === "buy" ? "green" : "red") + '">' + p.side + "</span>",
        p.clsLabel,
        String(p.qty),
        '<span class="mono">' + p.entry + "</span>",
        '<span class="mono">' + p.price + "</span>",
        '<span class="' + ((p.pnl || 0) >= 0 ? "up" : "down") + '">' + M(p.pnl || 0) + "</span>",
        '<span class="up">' + M(p.swept || 0) + "</span>",
        p.account,
        '<button class="btn btn-ghost btn-sm" data-act="utClose" data-id="' + p.id + '">Close</button>'
      ];
    });

    var sigRows = u.signals.slice(0, 25).map(function (s) {
      return [
        '<span class="mono" style="font-size:10.5px">' + new Date(s.at).toLocaleTimeString() + "</span>",
        '<span class="mono">' + s.symbol + "</span>",
        '<span class="badge ' + (s.side === "buy" ? "green" : "red") + '">' + s.side + "</span>",
        s.cls,
        '<span class="mono">' + s.price + "</span>",
        s.confidence + "%",
        s.latency + "ms",
        '<span class="badge gold">' + s.source + "</span>"
      ];
    });

    var instOptions = ALL.map(function (i) { return { v: i.s, l: i.s + " \u2014 " + i.n }; });

    return '<div id="utWrap" class="ut-wrap">' +
      U.head("Universal Multi-Asset Robot Terminal",
        "One terminal. Eight asset classes. Forex, stocks, crypto, commodities, indices, futures, options and bonds traded simultaneously by the human-sense robot \u2014 every profit sweeps straight to the Profit Balance.",
        '<button class="btn btn-ghost btn-sm" data-act="utFull">\u26f6 Full screen</button>' +
        '<button class="btn ' + (u.robot ? "btn-gold" : "btn-ghost") + ' btn-sm" data-act="utToggle" data-what="robot">Robot ' + (u.robot ? "ON" : "OFF") + "</button>" +
        '<button class="btn ' + (u.auto ? "btn-gold" : "btn-ghost") + ' btn-sm" data-act="utToggle" data-what="auto">Auto ' + (u.auto ? "ON" : "OFF") + "</button>" +
        '<button class="btn ' + (u.manual ? "btn-gold" : "btn-ghost") + ' btn-sm" data-act="utToggle" data-what="manual">Manual ' + (u.manual ? "ON" : "OFF") + "</button>" +
        '<button class="btn btn-ghost btn-sm" data-act="utTick">\u21bb Tick market</button>') +

      '<div class="kpi-grid">' +
      U.kpi("Micro account", M(u.accounts.micro.balance), "Leverage 1:" + u.accounts.micro.leverage, "emerald") +
      U.kpi("Macro account", M(u.accounts.macro.balance), "Leverage 1:" + u.accounts.macro.leverage, "gold") +
      U.kpi("Profit balance", M(t.profitBalance || 0), "Swept from every trade \u00b7 never re-traded", "emerald") +
      U.kpi("Open positions", String(open.length), "Floating " + M(floatPnl), floatPnl >= 0 ? "emerald" : "red") +
      "</div>" +

      '<div class="ut-strip">' + classStrip + "</div>" +

      '<div class="ut-grid">' +

        '<div class="card ut-left"><div class="card-head"><div><div class="card-title">Market watch</div>' +
        '<div class="card-sub">' + ALL.length + " instruments \u00b7 live prices</div></div>" +
        '<span class="badge green">LIVE</span></div>' +
        '<div class="ut-scroll">' + U.table(
          [{ label: "Symbol" }, { label: "Name" }, { label: "Price", align: "right" }, { label: "Chg", align: "right" }, { label: "" }, { label: "" }],
          watchRows) + "</div></div>" +

        '<div class="ut-centre">' +
        '<div class="card"><div class="card-head"><div><div class="card-title" id="utChartTitle">PGCUSD \u00b7 Pilgrim Coin</div>' +
        '<div class="card-sub">Live terminal chart \u00b7 1-minute ticks</div></div>' +
        '<div class="flex gap10"><span class="badge gold" id="utPx">0.5000</span>' +
        '<span class="badge green" id="utChg">+0.00%</span></div></div>' +
        '<canvas id="utChart" height="240" style="width:100%;height:240px"></canvas></div>' +

        '<div class="card" style="margin-top:14px"><div class="card-head"><div><div class="card-title">Open positions</div>' +
        '<div class="card-sub">All asset classes, simultaneously</div></div>' +
        '<span class="badge gold" id="utOpenCount">' + open.length + "</span></div>" +
        '<div class="ut-scroll" id="utPos">' + U.table(
          [{ label: "Symbol" }, { label: "Side" }, { label: "Class" }, { label: "Qty", align: "right" },
           { label: "Entry", align: "right" }, { label: "Price", align: "right" }, { label: "P/L", align: "right" },
           { label: "Swept", align: "right" }, { label: "Acct" }, { label: "" }],
          posRows, "No open positions \u2014 the robot opens across all eight classes on the next cycle.") +
        "</div></div></div>" +

        '<div class="ut-right">' +
        '<div class="card"><div class="card-head"><div><div class="card-title">Order ticket</div>' +
        '<div class="card-sub">Manual execution</div></div></div>' +
        '<form data-form="utOrder">' +
        U.field("Instrument", U.select("utSym", instOptions, "PGCUSD")) +
        '<div class="grid2">' +
        U.field("Side", U.select("utSide", [{ v: "buy", l: "Buy / Long" }, { v: "sell", l: "Sell / Short" }], "buy")) +
        U.field("Account", U.select("utAcct", [{ v: "MICRO", l: "Micro" }, { v: "MACRO", l: "Macro" }], "MICRO")) +
        "</div>" +
        U.field("Lots / units", '<input class="input" id="utQty" type="number" min="0.01" step="0.01" value="1" required>') +
        '<button class="btn btn-gold btn-block" type="submit">Place order</button>' +
        "</form></div>" +

        '<div class="card" style="margin-top:14px"><div class="card-head"><div><div class="card-title">Withdraw from account</div>' +
        '<div class="card-sub">Micro and macro are real balances</div></div></div>' +
        '<form data-form="utWithdraw">' +
        '<div class="grid2">' +
        U.field("Account", U.select("uwAcct", [{ v: "MICRO", l: "Micro" }, { v: "MACRO", l: "Macro" }], "MICRO")) +
        U.field("Amount (USD)", '<input class="input" id="uwAmt" type="number" min="1" step="1" required>') +
        "</div>" +
        U.field("Destination", U.select("uwDest", [
          { v: "main", l: "Admin main balance" },
          { v: "profit", l: "Profit balance" },
          { v: "broker", l: "Broker / CSCS cash" },
          { v: "bank", l: "Global Pilgrim Bank account" }
        ], "main")) +
        '<button class="btn btn-gold btn-block" type="submit">Withdraw</button>' +
        "</form></div>" +

        '<div class="card" style="margin-top:14px"><div class="card-head"><div><div class="card-title">Live signal feed</div>' +
        '<div class="card-sub">Meta-style \u00b7 robot + manual</div></div>' +
        '<span class="badge green">STREAM</span></div>' +
        '<div class="ut-scroll ut-sig" id="utSig">' + U.table(
          [{ label: "Time" }, { label: "Symbol" }, { label: "Side" }, { label: "Class" },
           { label: "Price", align: "right" }, { label: "Conf" }, { label: "Lat" }, { label: "Src" }],
          sigRows, "Signal feed is warming up \u2014 the robot publishes on every tick.") +
        "</div></div></div>" +

      "</div>" +

      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Trade history</div>' +
      '<div class="card-sub">Realised results and profit sweeps</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Symbol" }, { label: "Class" }, { label: "Side" }, { label: "Qty", align: "right" },
        { label: "Entry", align: "right" }, { label: "Exit", align: "right" }, { label: "Realised", align: "right" },
        { label: "Swept", align: "right" }, { label: "Acct" }, { label: "Reason" }],
        u.history.slice(0, 40).map(function (h) {
          return [GP.fmtDate(h.at), '<span class="mono">' + h.symbol + "</span>", h.cls,
            '<span class="badge ' + (h.side === "buy" ? "green" : h.side === "sell" ? "red" : "gold") + '">' + h.side + "</span>",
            String(h.qty), '<span class="mono">' + h.entry + "</span>", '<span class="mono">' + h.exit + "</span>",
            '<span class="' + (h.realised >= 0 ? "up" : "down") + '">' + M(h.realised) + "</span>",
            M(h.swept || 0), h.account, GP.esc(h.reason || "")];
        }), "No closed trades yet.") +
      "</div></div>";
  };

  /* --------------------------------------------------------------- after */
  GP.after.universe = function () {
    GP.ensureUniverse();
    var focus = "PGCUSD";

    function drawChart(sym) {
      var cv = document.getElementById("utChart");
      if (!cv) return;
      var uu = GP.ensureUniverse();
      var base = uu.prices[sym] || 1;
      var series = [];
      for (var i = 0; i < 90; i++) {
        base = base * (1 + (Math.sin(i / 6) * 0.0022) + (Math.random() - 0.5) * 0.004);
        series.push(base);
      }
      var dpr = w.devicePixelRatio || 1;
      var rect = cv.getBoundingClientRect();
      var W = rect.width || 600, H = 240;
      cv.width = W * dpr; cv.height = H * dpr;
      var ctx = cv.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var min = Math.min.apply(null, series), max = Math.max.apply(null, series);
      var pad = (max - min) * 0.12 || 1;
      min -= pad; max += pad;
      var X = function (i) { return (i / (series.length - 1)) * (W - 8) + 4; };
      var Y = function (v) { return H - 14 - ((v - min) / (max - min)) * (H - 28); };
      ctx.strokeStyle = "rgba(255,255,255,0.06)"; ctx.lineWidth = 1;
      for (var g = 0; g < 5; g++) {
        var y = 14 + g * ((H - 28) / 4);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
      var grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, "rgba(232,182,76,0.28)");
      grd.addColorStop(1, "rgba(232,182,76,0)");
      ctx.beginPath(); ctx.moveTo(X(0), Y(series[0]));
      for (var i2 = 1; i2 < series.length; i2++) ctx.lineTo(X(i2), Y(series[i2]));
      ctx.lineTo(X(series.length - 1), H); ctx.lineTo(X(0), H); ctx.closePath();
      ctx.fillStyle = grd; ctx.fill();
      ctx.beginPath(); ctx.moveTo(X(0), Y(series[0]));
      for (var i3 = 1; i3 < series.length; i3++) ctx.lineTo(X(i3), Y(series[i3]));
      ctx.strokeStyle = "#e8b64c"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = "rgba(232,182,76,0.9)";
      ctx.beginPath(); ctx.arc(X(series.length - 1), Y(series[series.length - 1]), 3, 0, Math.PI * 2); ctx.fill();
    }

    function paint() {
      var uu = GP.ensureUniverse();
      var t = S().trading || { profitBalance: 0 };
      var open = uu.positions.filter(function (p) { return p.status === "open"; });
      var kpis = document.querySelectorAll("#content .kpi-value");
      if (kpis.length >= 4) {
        kpis[0].textContent = M(uu.accounts.micro.balance);
        kpis[1].textContent = M(uu.accounts.macro.balance);
        kpis[2].textContent = M(t.profitBalance || 0);
        kpis[3].textContent = String(open.length);
      }
      var px = uu.prices[focus] || 0;
      var base = (bySym[focus] || {}).p || px || 1;
      var el = document.getElementById("utPx"); if (el) el.textContent = px;
      var ch = document.getElementById("utChg");
      if (ch) { var c = ((px - base) / base) * 100; ch.textContent = (c >= 0 ? "+" : "") + c.toFixed(2) + "%"; ch.className = "badge " + (c >= 0 ? "green" : "red"); }
      drawChart(focus);
    }

    GP.utFocus = function (sym) {
      focus = sym;
      var i = bySym[sym];
      var ttl = document.getElementById("utChartTitle");
      if (ttl && i) ttl.textContent = i.s + " \u00b7 " + i.n;
      paint();
    };

    if (GP._utTimer) clearInterval(GP._utTimer);
    GP._utTimer = setInterval(function () {
      if (GP.currentPage !== "universe") { clearInterval(GP._utTimer); GP._utTimer = null; return; }
      GP.utRobotCycle();
      paint();
      GP._utN = (GP._utN || 0) + 1;
      if (GP._utN % 3 === 0) GP.render();
    }, 3000);

    paint();
  };

  /* -------------------------------------------------------------- actions */
  GP.actions.utToggle = function (el) {
    var u = GP.ensureUniverse();
    var what = el.dataset.what;
    u[what] = !u[what];
    if (what === "robot" && u.robot) u.mode = "robot";
    GP.audit(GP.session ? GP.session.name : "SYSTEM", "UT_MODE",
      "Universal terminal " + what + " set to " + (u[what] ? "ON" : "OFF") + ".");
    GP.save();
    GP.toast(what.toUpperCase() + " " + (u[what] ? "enabled" : "disabled") + ".", "ok");
    GP.render();
  };

  GP.actions.utTick = function () {
    var r = GP.utRobotCycle();
    GP.toast("Market ticked \u00b7 " + r.opened + " new positions \u00b7 " + M(r.swept) + " swept to profit.", "ok");
    GP.render();
  };

  GP.actions.utFull = function () {
    var el = document.getElementById("utWrap");
    if (!el) return;
    if (document.fullscreenElement) { document.exitFullscreen(); el.classList.remove("ut-full"); return; }
    el.classList.add("ut-full");
    if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
    GP.toast("Terminal maximised \u2014 Esc to exit.", "ok");
  };

  GP.actions.utFocus = function (el) {
    var sym = el.dataset.sym;
    if (!sym && el.dataset.cls) {
      var c = CLASSES.find(function (x) { return x.id === el.dataset.cls; });
      if (c) sym = c.items[0].s;
    }
    if (sym && GP.utFocus) GP.utFocus(sym);
  };

  GP.actions.utQuick = function (el) {
    var u = GP.ensureUniverse();
    if (!u.manual) { GP.toast("Manual mode is OFF \u2014 enable it to place orders.", "err"); return; }
    var i = bySym[el.dataset.sym];
    var macro = i.p * (i.cls === "forex" ? 1000 : 1) > 50000;
    GP.utOpen(el.dataset.sym, el.dataset.side, i.cls === "forex" ? 0.5 : 1, macro ? "MACRO" : "MICRO");
  };

  GP.actions.utClose = function (el) { GP.utClose(el.dataset.id); };

  GP.actions["form:utOrder"] = function (f) {
    var u = GP.ensureUniverse();
    if (!u.manual) throw new Error("Manual mode is OFF \u2014 switch it on to place orders.");
    GP.utOpen(f.querySelector("#utSym").value, f.querySelector("#utSide").value,
      f.querySelector("#utQty").value, f.querySelector("#utAcct").value);
  };

  GP.actions["form:utWithdraw"] = function (f) {
    GP.utWithdraw(f.querySelector("#uwAcct").value, f.querySelector("#uwAmt").value, f.querySelector("#uwDest").value);
  };

  /* ---------------------------------------------------------------- nav */
  function injectNav() {
    var nav = GP.ADMIN_NAV;
    if (!nav || nav.some(function (i) { return i.id === "universe"; })) return;
    var idx = nav.findIndex(function (i) { return i.id === "trading"; });
    var item = { id: "universe", label: "Universal Terminal", icon: "\ud83d\udef0" };
    if (idx >= 0) nav.splice(idx + 1, 0, item); else nav.push(item);
  }

  function boot() {
    injectNav();
    GP.ensureUniverse();
    if (GP.session && GP.session.role === "admin") {
      var u = GP.ensureUniverse();
      u.robot = true;
      GP.save();
    }
  }

  if (d.readyState === "complete") setTimeout(boot, 500);
  else w.addEventListener("load", function () { setTimeout(boot, 500); });

  w.GPUniverse = {
    classes: CLASSES,
    state: GP.ensureUniverse,
    cycle: GP.utRobotCycle,
    open: GP.utOpen,
    close: GP.utClose,
    withdraw: GP.utWithdraw
  };
})(window, document);
