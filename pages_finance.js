/* ============================================================================
   GLOBAL PILGRIM — pages_finance.js
   Financial statements · trading desk · P&L · central banking · institutions
   branches · compliance · audit · wallets & mining · cards · settings
   ============================================================================ */
(function () {
  "use strict";
  const GP = window.GP, U = GP.ui, esc = GP.esc;
  const S = () => GP.state();
  const M = GP.money;

  function card(title, sub, body, actions, cls) {
    return '<div class="card ' + (cls || "") + '"><div class="card-head"><div><div class="card-title">' +
      esc(title) + "</div>" + (sub ? '<div class="card-sub">' + esc(sub) + "</div>" : "") +
      "</div>" + (actions ? '<div class="flex gap6" style="flex-wrap:wrap">' + actions + "</div>" : "") +
      "</div>" + body + "</div>";
  }

  function rate(cur) {
    return { NGN: 1, USD: 1540, GBP: 1950, CNY: 212, EUR: 1670 }[cur] || 1;
  }

  function curTabs(active, act) {
    return '<div class="tabs" style="margin-bottom:16px">' + Object.keys(GP.CUR).map(c =>
      '<button class="tab' + (c === active ? " active" : "") + '" data-act="' + (act || "stmtCur") + '" data-cur="' + c + '">' +
      GP.CUR[c].flag + " " + c + "</button>").join("") + "</div>";
  }

  /* ==================================================================== */
  /* FINANCIAL STATEMENTS                                                 */
  /* ==================================================================== */
  GP.pages.statements = function () {
    const cur = GP._stmtCur || "NGN";
    const f = GP.financials(cur);
    const tb = f.tb;
    const equityTotal = f.equity + f.netProfit;
    const balanced = Math.abs(f.assets - (f.liabilities + equityTotal)) < 1;

    const bsRows = tb.rows.filter(r => ["asset", "liability", "equity"].includes(r.type)).map(r => {
      const net = r.type === "asset" ? r.debit - r.credit : r.credit - r.debit;
      return [
        '<span class="mono tiny">' + esc(r.code) + "</span>",
        esc(r.name),
        '<span class="badge ' + (r.type === "asset" ? "blue" : r.type === "liability" ? "amber" : "gold") + '">' + r.type + "</span>",
        '<span class="mono">' + M(net, cur) + "</span>"
      ];
    });

    const isRows = tb.rows.filter(r => ["income", "expense"].includes(r.type)).map(r => {
      const net = r.type === "income" ? r.credit - r.debit : r.debit - r.credit;
      return [
        '<span class="mono tiny">' + esc(r.code) + "</span>",
        esc(r.name),
        '<span class="badge ' + (r.type === "income" ? "green" : "red") + '">' + r.type + "</span>",
        '<span class="mono">' + M(net, cur) + "</span>"
      ];
    });

    const tbRows = tb.rows.map(r => [
      '<span class="mono tiny">' + esc(r.code) + "</span>",
      esc(r.name),
      '<span class="badge ' + (r.type === "asset" ? "blue" : r.type === "liability" ? "amber" : r.type === "equity" ? "gold" : r.type === "income" ? "green" : "red") + '">' + r.type + "</span>",
      '<span class="mono">' + M(r.debit, cur) + "</span>",
      '<span class="mono">' + M(r.credit, cur) + "</span>"
    ]);

    return U.head("Financial Statements", "Statutory reporting derived directly from the double-entry general ledger. Currency-isolated balancing enforced.",
      '<button class="btn btn-ghost btn-sm" data-act="exportCsv" data-table="trial">Export trial balance</button>' +
      '<button class="btn btn-gold btn-sm" data-act="print">Print statements</button>') +
      curTabs(cur) +
      '<div class="kpi-grid">' +
      U.kpi("Total assets", M(f.assets, cur), "Ledger-derived", "emerald") +
      U.kpi("Total liabilities", M(f.liabilities, cur), "Customer deposits & payables", "gold") +
      U.kpi("Equity incl. profit", M(equityTotal, cur), "Share capital + retained", "emerald") +
      U.kpi("Net profit (period)", M(f.netProfit, cur), balanced ? "Balance sheet balances" : "Review ledger", balanced ? "emerald" : "red") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Statement of Financial Position", "As at " + GP.fmtDate(GP.now()),
        U.table([
          { label: "Code" }, { label: "Account" }, { label: "Class" }, { label: "Balance", align: "right" }
        ], bsRows, "No balance sheet accounts.") +
        '<div style="margin-top:14px">' +
        U.stat("Total assets", M(f.assets, cur)) +
        U.stat("Total liabilities", M(f.liabilities, cur)) +
        U.stat("Share capital & reserves", M(f.equity, cur)) +
        U.stat("Current period profit", M(f.netProfit, cur), f.netProfit >= 0 ? "green" : "red") +
        U.stat("Liabilities + equity", M(f.liabilities + equityTotal, cur)) +
        '<div class="notice ' + (balanced ? "green" : "") + '" style="margin-top:12px">' +
        (balanced ? "Assets equal liabilities plus equity. The ledger is balanced in " + cur + "." :
          "Imbalance detected in " + cur + ". Review unposted or single-sided journals.") + "</div></div>") +
      card("Statement of Profit or Loss", "Period to " + GP.fmtDate(GP.now()),
        U.table([
          { label: "Code" }, { label: "Account" }, { label: "Class" }, { label: "Amount", align: "right" }
        ], isRows, "No income or expense postings.") +
        '<div style="margin-top:14px">' +
        U.stat("Total income", M(f.income, cur), "green") +
        U.stat("Total expenses", M(f.expense, cur), "red") +
        U.stat("Net profit", M(f.netProfit, cur), f.netProfit >= 0 ? "green" : "red") + "</div>") +
      "</div>" +
      card("Trial Balance", "All posted journals · " + cur + " only",
        U.table([
          { label: "Code" }, { label: "Account" }, { label: "Class" },
          { label: "Debit", align: "right" }, { label: "Credit", align: "right" }
        ], tbRows, "No journals posted in this currency.") +
        '<div class="flex between" style="margin-top:14px">' +
        '<div class="mono small">Debits ' + M(tb.totalDebit, cur) + "</div>" +
        '<div class="mono small">Credits ' + M(tb.totalCredit, cur) + "</div>" +
        '<div class="mono small ' + (Math.abs(tb.totalDebit - tb.totalCredit) < 1 ? "green" : "red") + '">' +
        (Math.abs(tb.totalDebit - tb.totalCredit) < 1 ? "BALANCED" : "OUT OF BALANCE") + "</div></div>");
  };

  GP.actions.stmtCur = function (el) { GP._stmtCur = el.dataset.cur; GP.render(); };

  /* ==================================================================== */
  /* TRADING DESK                                                         */
  /* ==================================================================== */
  GP.pages.trading = function () {
    const st = S();
    const tr = st.trading;
    const pgc = st.instruments.find(i => i.symbol === "PGC") || { price: 0.5, prev: 0.5 };
    const gpsc = st.instruments.find(i => i.symbol === "GPSC") || { price: 5, prev: 5 };
    const up = GP.unrealisedPL();
    const positions = tr.positions || [];
    const trades = (tr.trades || []).slice(0, 12);

    const instRows = st.instruments.map(i => {
      const chg = i.prev ? ((i.price - i.prev) / i.prev) * 100 : 0;
      return [
        '<div style="font-size:12.5px"><b>' + esc(i.symbol) + "</b></div>" +
        '<div class="tiny muted">' + esc(i.name) + "</div>",
        '<span class="badge gold">' + esc(i.market) + "</span>",
        '<span class="mono">' + M(i.price, i.currency) + "</span>",
        '<span class="' + (chg >= 0 ? "green" : "red") + ' mono tiny">' + GP.pct(chg) + "</span>",
        '<div class="flex gap6">' +
        '<button class="btn btn-emerald btn-xs" data-act="tradeBuy" data-sym="' + esc(i.symbol) + '">Buy</button>' +
        '<button class="btn btn-danger btn-xs" data-act="tradeSell" data-sym="' + esc(i.symbol) + '">Sell</button></div>'
      ];
    });

    const posRows = positions.map(p => {
      const inst = st.instruments.find(i => i.symbol === p.symbol) || { price: p.entry };
      const pnl = (inst.price - p.entry) * p.qty;
      const c = GP.customer(p.customerId);
      return [
        '<div style="font-size:12px">' + esc(c ? c.name : p.customerId) + "</div>",
        '<b class="mono">' + esc(p.symbol) + "</b>",
        '<span class="mono">' + p.qty + "</span>",
        '<span class="mono">' + M(p.entry, "USD") + "</span>",
        '<span class="mono">' + M(inst.price, "USD") + "</span>",
        '<span class="mono ' + (pnl >= 0 ? "green" : "red") + '">' + M(pnl, "USD") + "</span>",
        '<button class="btn btn-ghost btn-xs" data-act="posClose" data-id="' + p.id + '">Close</button>'
      ];
    });

    const tradeRows = trades.map(t => {
      const c = GP.customer(t.customerId);
      return [
        '<span class="tiny mono">' + GP.fmtDate(t.at, true) + "</span>",
        esc(c ? c.name : t.customerId),
        '<span class="badge ' + (t.side === "BUY" ? "green" : "red") + '">' + t.side + "</span>",
        '<b class="mono">' + esc(t.symbol) + "</b>",
        '<span class="mono">' + t.qty + "</span>",
        '<span class="mono">' + M(t.price, "USD") + "</span>",
        '<span class="mono ' + (Number(t.pnl) >= 0 ? "green" : "red") + '">' + M(t.pnl || 0, "USD") + "</span>"
      ];
    });

    return U.head("Trading Desk", "Pilgrim Coin at $0.50 and Global Pilgrim Share at $5.00. Robot buys on rising markets and sells on falling markets on a 6-second cycle.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Refresh prices</button>' +
      '<button class="btn ' + (tr.robot ? "btn-danger" : "btn-emerald") + ' btn-sm" data-act="robotToggle">' +
      (tr.robot ? "Pause robot" : "Start robot") + "</button>") +
      '<div class="kpi-grid">' +
      U.kpi("Pilgrim Coin (PGC)", M(pgc.price, "USD"), "Target issue price $0.50", "gold") +
      U.kpi("Pilgrim Share (GPSC)", M(gpsc.price, "USD"), "Capital share $5.00", "emerald") +
      U.kpi("Realised P&L", M(tr.realized || 0, "USD"), "Settled to profit balance", "emerald") +
      U.kpi("Unrealised P&L", M(up, "USD"), positions.length + " open position(s)", up >= 0 ? "emerald" : "red") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Market Price Action", "Live tick · 6 second robot cycle",
        '<div class="chart-box"><canvas id="priceChart"></canvas></div>' +
        '<div class="chart-legend"><span><i style="background:#e8b64c"></i>PGC</span>' +
        '<span><i style="background:#22d3a5"></i>GPSC</span>' +
        '<span class="muted">Robot: ' + (tr.robot ? "ACTIVE — buy on rise, sell on fall" : "PAUSED") + "</span></div>") +
      card("Robot & Profit Balances", "Only Global Pilgrim Bank may add or remove credit",
        U.stat("Robot status", tr.robot ? "ACTIVE" : "PAUSED", tr.robot ? "green" : "red") +
        U.stat("Cycle interval", "6 seconds") +
        U.stat("Open positions", String(positions.length)) +
        U.stat("Trades executed", String((tr.trades || []).length)) +
        U.stat("Bank trading profit", M(st.admin.profitBalance || 0, "USD"), "green") +
        U.stat("Last tick", GP.fmtDate(tr.lastTick, true)) +
        '<div class="notice blue" style="margin-top:12px">Customer profit balances are segregated from principal. Trading profit is credited to the Pilgrim profit balance and never merged with the main wallet without bank authorisation.</div>') +
      "</div>" +
      card("Instrument Board", "Full listings · forex, crypto, metals, energy, indices and equities",
        U.table([
          { label: "Instrument" }, { label: "Market" }, { label: "Price", align: "right" },
          { label: "Change", align: "right" }, { label: "Trade", align: "right" }
        ], instRows, "No instruments listed.")) +
      '<div class="dash-grid" style="margin-top:16px">' +
      card("Open Positions", "Marked to live market",
        U.table([
          { label: "Client" }, { label: "Symbol" }, { label: "Qty", align: "right" },
          { label: "Entry", align: "right" }, { label: "Mark", align: "right" },
          { label: "P&L", align: "right" }, { label: "" }
        ], posRows, "No open positions.")) +
      card("Trade Blotter", "Most recent executions",
        U.table([
          { label: "Time" }, { label: "Client" }, { label: "Side" }, { label: "Symbol" },
          { label: "Qty", align: "right" }, { label: "Price", align: "right" }, { label: "P&L", align: "right" }
        ], tradeRows, "No trades executed yet.")) +
      "</div>";
  };

  GP.after.trading = function () {
    const st = S();
    const pgc = st.instruments.find(i => i.symbol === "PGC");
    const gpsc = st.instruments.find(i => i.symbol === "GPSC");
    if (!pgc || !gpsc) return;
    GP.lineChart(document.getElementById("priceChart"), [
      { data: pgc.history.slice(-48), color: "#e8b64c", fill: "rgba(232,182,76,.25)" },
      { data: gpsc.history.slice(-48), color: "#22d3a5", fill: "rgba(34,211,165,.16)" }
    ]);
  };

  GP.actions.robotToggle = function () {
    const st = S();
    st.trading.robot = !st.trading.robot;
    GP.audit("ADM-001", "ROBOT_TOGGLE", "Robot trading " + (st.trading.robot ? "enabled" : "paused"));
    GP.save(true);
    GP.toast("Robot trading " + (st.trading.robot ? "enabled" : "paused") + ".");
    GP.render();
  };

  GP.actions.tradeBuy = function (el) { tradeDialog(el.dataset.sym, "BUY"); };
  GP.actions.tradeSell = function (el) { tradeDialog(el.dataset.sym, "SELL"); };

  function tradeDialog(symbol, side) {
    const st = S();
    const inst = st.instruments.find(i => i.symbol === symbol);
    if (!inst) return;
    const customers = st.customers.filter(c => c.status === "active");
    const isSell = side === "SELL";
    const openPos = (st.trading.positions || []).filter(p => p.symbol === symbol);

    const body = isSell
      ? (openPos.length ? U.table(["Client", "Qty", "Entry", "Mark", "P&L", ""], openPos.map(p => {
        const c = GP.customer(p.customerId);
        const pnl = (inst.price - p.entry) * p.qty;
        return [esc(c ? c.name : p.customerId), p.qty, M(p.entry, "USD"), M(inst.price, "USD"),
          '<span class="mono ' + (pnl >= 0 ? "green" : "red") + '">' + M(pnl, "USD") + "</span>",
          '<button class="btn btn-danger btn-xs" data-act="posClose" data-id="' + p.id + '">Close</button>'];
      }), "No open positions for this instrument.") : U.empty("No open positions for this instrument."))
      : '<form data-form="tradeBuy">' +
      U.field("Client", U.select("tbCustomer", customers.map(c => ({ value: c.id, label: c.name + " · " + c.id })))) +
      U.field("Quantity", U.input("tbQty", { type: "number", value: "20", min: 1, step: "1" })) +
      U.field("Market price", '<input class="input" value="' + M(inst.price, "USD") + '" disabled>', "Execution at prevailing market price.") +
      '<div class="notice blue">Buy orders debit the client USD domiciliary account. Only Global Pilgrim Bank can add or remove trading credit.</div>' +
      '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-cancel>Cancel</button>' +
      '<button type="submit" class="btn btn-emerald btn-sm">Place buy order</button></div></form>';

    const d = GP.dialog({ title: side + " " + symbol, sub: inst.name + " · " + inst.market, body, wide: true });
    const cancel = d.querySelector("[data-cancel]");
    if (cancel) cancel.onclick = () => d.closeDialog();
    d.querySelectorAll("[data-act='posClose']").forEach(b => {
      b.addEventListener("click", () => { d.closeDialog(); GP.actions.posClose(b); });
    });
  }

  GP.actions["form:tradeBuy"] = function (f) {
    const cid = f.querySelector("#tbCustomer").value;
    const qty = Number(f.querySelector("#tbQty").value);
    const sym = (GP._tradeSym || "PGC");
    GP.openPosition(cid, sym, qty);
    GP.toast("Buy order executed.");
    GP.render();
  };

  /* the dialog needs the symbol remembered */
  const _tradeBuy = GP.actions.tradeBuy;
  GP.actions.tradeBuy = function (el) { GP._tradeSym = el.dataset.sym; _tradeBuy(el); };

  GP.actions.posClose = function (el) {
    const pnl = GP.closePosition(el.dataset.id);
    GP.toast("Position closed. P&L " + M(pnl, "USD") + " credited to profit balance.");
    GP.render();
  };

  /* ==================================================================== */
  /* PROFIT & LOSS                                                        */
  /* ==================================================================== */
  GP.pages.pnl = function () {
    const p = GP.pnl();
    const revenue = p.fees + Math.max(0, p.tradingRealised) + p.fxGains + p.interest;
    const cost = p.opex + p.staff + p.tech;
    const margin = revenue ? (p.net / revenue) * 100 : 0;

    const lines = [
      ["Fees & commission income", p.fees, "income"],
      ["Trading income — realised", p.tradingRealised, "income"],
      ["Trading income — unrealised", p.tradingUnrealised, "income"],
      ["Foreign exchange gains", p.fxGains, "income"],
      ["Interest income", p.interest, "income"],
      ["Operating expenses", -p.opex, "expense"],
      ["Staff costs", -p.staff, "expense"],
      ["Technology & infrastructure", -p.tech, "expense"]
    ];

    const rows = lines.map(l => [
      esc(l[0]),
      '<span class="badge ' + (l[2] === "income" ? "green" : "red") + '">' + l[2] + "</span>",
      '<span class="mono ' + (l[1] >= 0 ? "green" : "red") + '">' + M(l[1], "NGN") + "</span>"
    ]);

    return U.head("Profit & Loss", "Divisional profitability across fees, treasury, FX and robot trading.",
      '<button class="btn btn-ghost btn-sm" data-act="print">Print P&L</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Total revenue", M(revenue, "NGN"), "Fees · trading · FX · interest", "emerald") +
      U.kpi("Total cost", M(cost, "NGN"), "Opex · staff · technology", "red") +
      U.kpi("Net profit", M(p.net, "NGN"), "After all charges", p.net >= 0 ? "emerald" : "red") +
      U.kpi("Net margin", GP.pct(margin), "Profit / revenue", "gold") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Income Statement Detail", "Management accounts · NGN",
        U.table([{ label: "Line item" }, { label: "Type" }, { label: "Amount", align: "right" }], rows, "No P&L data.") +
        '<div style="margin-top:14px">' +
        U.stat("Revenue", M(revenue, "NGN"), "green") +
        U.stat("Cost", M(cost, "NGN"), "red") +
        U.stat("Net profit", M(p.net, "NGN"), p.net >= 0 ? "green" : "red") + "</div>") +
      card("Revenue vs Cost", "Rolling comparison",
        '<div class="chart-box"><canvas id="pnlChart"></canvas></div>' +
        '<div class="chart-legend"><span><i style="background:#22d3a5"></i>Revenue</span>' +
        '<span><i style="background:#f05d6b"></i>Cost</span></div>' +
        '<div style="margin-top:14px">' +
        U.stat("Trading realised", M(p.tradingRealised, "NGN")) +
        U.stat("Trading unrealised", M(p.tradingUnrealised, "NGN")) +
        U.stat("Bank profit balance", M(S().admin.profitBalance || 0, "USD"), "green") + "</div>") +
      "</div>" +
      card("Divisional Contribution", "Eight-division operating model",
        '<div class="mini-list">' +
        [
          ["Central Banking", 0.14], ["Commercial Banking", 0.31], ["Accounting & Ledger", 0.05],
          ["Payments & Settlement", 0.22], ["Trading & Investment", 0.18],
          ["Market Intelligence", 0.04], ["Communication & Chat", 0.02], ["Security & Compliance", 0.04]
        ].map(d => '<div class="mini-row"><span class="lbl">' + d[0] + '</span>' +
          '<span class="val">' + GP.pct(d[1] * 100) + "</span></div>").join("") + "</div>");
  };

  GP.after.pnl = function () {
    const p = GP.pnl();
    const rev = [0.72, 0.78, 0.81, 0.86, 0.9, 0.94, 1].map(x => (p.fees + p.interest + p.fxGains) * x);
    const cost = [0.88, 0.9, 0.87, 0.92, 0.95, 0.97, 1].map(x => (p.opex + p.staff + p.tech) * x);
    GP.lineChart(document.getElementById("pnlChart"), [
      { data: rev, color: "#22d3a5", fill: "rgba(34,211,165,.2)" },
      { data: cost, color: "#f05d6b", fill: "rgba(240,93,107,.14)" }
    ]);
  };

  /* ==================================================================== */
  /* CENTRAL BANKING                                                      */
  /* ==================================================================== */
  GP.pages.central = function () {
    const st = S();
    const f = GP.financials("NGN");
    const capital = f.equity;
    const tiers = [
      { name: "Regional licence", req: 50000000000, note: "₦50 billion" },
      { name: "National licence", req: 200000000000, note: "₦200 billion" },
      { name: "International licence", req: 500000000000, note: "₦500 billion" }
    ];
    const totals = GP.currencyTotals();

    return U.head("Central Banking", "Supervision, reserves, monetary operations and licence capital adequacy.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Refresh</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Share capital & reserves", M(capital, "NGN"), "Tier 2 capital base", "emerald") +
      U.kpi("Reserve ratio", "27.5%", "CBN cash reserve requirement", "gold") +
      U.kpi("Liquidity ratio", "68.4%", "Minimum 30%", "emerald") +
      U.kpi("Open supervisory alerts", String(st.alerts.filter(a => a.status === "open").length), "Fraud & compliance", "red") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Licence Capital Adequacy", "CBN Banking Licence Categories",
        tiers.map(t => {
          const pct = Math.min(100, (capital / t.req) * 100);
          return '<div style="margin-bottom:16px"><div class="flex between" style="margin-bottom:6px">' +
            '<b class="small">' + t.name + "</b><span class=\"mono tiny\">" + t.note + "</span></div>" +
            '<div class="progress"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
            '<div class="tiny muted" style="margin-top:5px">' + M(capital, "NGN") + " of " + M(t.req, "NGN") +
            " · " + pct.toFixed(1) + "% funded</div></div>";
        }).join("") +
        '<div class="notice">Licence capital tiers are regulatory reference points. Holding capital does not itself confer a banking licence; licensing is granted by the Central Bank of Nigeria.</div>') +
      card("Reserves by Currency", "Segregated settlement pools",
        '<div class="mini-list">' + Object.keys(totals).map(c =>
          '<div class="mini-row"><span class="lbl">' + GP.CUR[c].flag + " " + c + " — " + GP.CUR[c].name + "</span>" +
          '<span class="val">' + M(totals[c], c) + "</span></div>").join("") + "</div>" +
        '<div style="margin-top:16px">' +
        U.stat("Base currency", "NGN") +
        U.stat("Settlement window", "T+0 intraday · T+1 NIP") +
        U.stat("Clearing houses", "NIBSS · SWIFT · Interswitch") + "</div>") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Monetary Policy Rates", "Reference rates applied to product pricing",
        '<div class="mini-list">' +
        [["Monetary Policy Rate", "27.50%"], ["Cash Reserve Ratio", "27.50%"],
          ["Liquidity Ratio", "30.00%"], ["Standing Lending Facility", "31.75%"],
          ["Standing Deposit Facility", "25.75%"], ["Interbank Overnight", "26.80%"]]
          .map(r => '<div class="mini-row"><span class="lbl">' + r[0] + '</span><span class="val">' + r[1] + "</span></div>").join("") +
        "</div>") +
      card("Owner Treasury Position", "Only Global Pilgrim Bank may create or remove credit",
        U.stat("Main balance", M(st.admin.mainBalance || 0, "NGN"), "green") +
        U.stat("Profit balance", M(st.admin.profitBalance || 0, "USD"), "green") +
        U.stat("Total deposits (NGN equiv.)", M(GP.totalDepositsNGN(), "NGN")) +
        '<div class="flex gap6 mt16" style="flex-wrap:wrap">' +
        '<button class="btn btn-emerald btn-sm" data-act="adminAdjust" data-dir="credit">Credit main balance</button>' +
        '<button class="btn btn-danger btn-sm" data-act="adminAdjust" data-dir="debit">Debit main balance</button></div>' +
        '<div class="notice blue" style="margin-top:12px">Treasury adjustments are dual-authorised and permanently recorded in the immutable audit trail.</div>') +
      "</div>";
  };

  GP.actions.adminAdjust = function (el) {
    const dir = el.dataset.dir;
    const d = GP.dialog({
      title: (dir === "credit" ? "Credit" : "Debit") + " owner main balance",
      sub: "Dual authorisation required · action is permanently audited",
      body: '<form data-form="adminAdjust"><input type="hidden" id="aaDir" value="' + dir + '">' +
        U.field("Amount (NGN)", U.input("aaAmount", { type: "number", placeholder: "0.00", min: 0, step: "0.01" })) +
        U.field("Narration", U.input("aaNote", { placeholder: "Treasury funding" })) +
        U.field("Checker PIN", U.input("aaPin", { type: "password", placeholder: "••••" }), "Default checker PIN 2468.") +
        '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn ' + (dir === "credit" ? "btn-emerald" : "btn-danger") + ' btn-sm">Authorise</button></div></form>'
    });
    d.querySelector("[data-cancel]").onclick = () => d.closeDialog();
  };

  GP.actions["form:adminAdjust"] = function (f) {
    const st = S();
    const dir = f.querySelector("#aaDir").value;
    const amt = Number(f.querySelector("#aaAmount").value);
    const pin = f.querySelector("#aaPin").value;
    const note = f.querySelector("#aaNote").value || "Treasury adjustment";
    if (!(amt > 0)) throw new Error("Enter a valid amount.");
    if (pin !== st.admin.checkerPin) throw new Error("Dual authorisation failed: invalid checker PIN.");
    if (dir === "debit" && st.admin.mainBalance < amt) throw new Error("Insufficient owner main balance.");
    st.admin.mainBalance = Number(st.admin.mainBalance) + (dir === "credit" ? amt : -amt);
    GP.audit("ADM-001", "TREASURY_" + dir.toUpperCase(), M(amt, "NGN") + " · " + note);
    GP.notify("Treasury adjustment", M(amt, "NGN") + " " + dir + "ed to owner main balance.");
    GP.save(true);
    const d = document.querySelector(".modal.open");
    if (d) d.remove();
    GP.toast("Treasury balance updated.");
    GP.render();
  };

  /* ==================================================================== */
  /* INSTITUTIONS                                                         */
  /* ==================================================================== */
  GP.pages.institutions = function () {
    const st = S();
    const rows = st.institutions.map(i => [
      '<div style="font-size:12.5px"><b>' + esc(i.name) + "</b></div>" +
      '<div class="tiny muted mono">' + esc(i.code) + "</div>",
      '<span class="badge blue">' + esc(i.type) + "</span>",
      '<span class="mono">' + M(i.capital, "NGN") + "</span>",
      '<div class="flex gap6" style="align-items:center"><div class="progress" style="width:80px"><i style="width:' + i.liquidity + '%"></i></div>' +
      '<span class="tiny mono">' + i.liquidity + "%</span></div>",
      String(i.branches),
      U.badge(i.status),
      '<div class="flex gap6">' +
      '<button class="btn btn-ghost btn-xs" data-act="instToggle" data-id="' + i.id + '">' +
      (i.status === "licensed" ? "Suspend" : "Re-license") + "</button></div>"
    ]);

    return U.head("Institution Registry", "Licensed counterparties, microfinance institutions and settlement participants.",
      '<button class="btn btn-gold btn-sm" data-act="instNew">+ Register institution</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Registered institutions", String(st.institutions.length), "Banks & microfinance", "emerald") +
      U.kpi("Licensed", String(st.institutions.filter(i => i.status === "licensed").length), "Active participants", "gold") +
      U.kpi("Aggregate capital", M(st.institutions.reduce((s, i) => s + i.capital, 0), "NGN"), "Registry total", "emerald") +
      U.kpi("Branch network", String(st.institutions.reduce((s, i) => s + i.branches, 0)), "Nationwide", "gold") +
      "</div>" +
      card("Participant Directory", "NIP / NIBSS / SWIFT membership",
        U.table([
          { label: "Institution" }, { label: "Type" }, { label: "Capital", align: "right" },
          { label: "Liquidity" }, { label: "Branches", align: "right" }, { label: "Status" }, { label: "" }
        ], rows, "No institutions registered."));
  };

  GP.actions.instNew = function () {
    const d = GP.dialog({
      title: "Register institution",
      sub: "Adds a counterparty to the settlement directory",
      body: '<form data-form="instNew">' +
        U.field("Institution name", U.input("inName", { placeholder: "Example Bank Plc" })) +
        U.field("Bank code", U.input("inCode", { placeholder: "000" })) +
        U.field("Type", U.select("inType", ["Commercial Bank", "Microfinance Bank", "Merchant Bank", "Payment Service Bank", "Bureau de Change"])) +
        U.field("Capital (NGN)", U.input("inCap", { type: "number", value: "50000000000" })) +
        U.field("Branches", U.input("inBr", { type: "number", value: "1" })) +
        '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn-gold btn-sm">Register</button></div></form>'
    });
    d.querySelector("[data-cancel]").onclick = () => d.closeDialog();
  };

  GP.actions["form:instNew"] = function (f) {
    const st = S();
    const name = f.querySelector("#inName").value.trim();
    const code = f.querySelector("#inCode").value.trim();
    if (!name || !code) throw new Error("Institution name and code are required.");
    st.institutions.push({
      id: GP.uid("INS"), name, code, type: f.querySelector("#inType").value,
      status: "licensed", capital: Number(f.querySelector("#inCap").value) || 0,
      liquidity: 55 + Math.random() * 20, branches: Number(f.querySelector("#inBr").value) || 1
    });
    GP.audit("ADM-001", "INSTITUTION_ADDED", name + " · code " + code);
    GP.save(true);
    const d = document.querySelector(".modal.open"); if (d) d.remove();
    GP.toast("Institution registered.");
    GP.render();
  };

  GP.actions.instToggle = function (el) {
    const st = S();
    const i = st.institutions.find(x => x.id === el.dataset.id);
    if (!i) return;
    i.status = i.status === "licensed" ? "suspended" : "licensed";
    GP.audit("ADM-001", "INSTITUTION_STATUS", i.name + " → " + i.status);
    GP.save(true);
    GP.render();
  };

  /* ==================================================================== */
  /* BRANCHES                                                             */
  /* ==================================================================== */
  GP.pages.branches = function () {
    const st = S();
    const rows = st.branches.map(b => {
      const staff = 12 + (b.id.charCodeAt(b.id.length - 1) % 30);
      return [
        '<div style="font-size:12.5px"><b>' + esc(b.name) + "</b></div>" +
        '<div class="tiny muted mono">' + esc(b.code) + "</div>",
        esc(b.city),
        esc(b.country),
        String(staff),
        U.badge(b.status),
        '<button class="btn btn-ghost btn-xs" data-act="branchToggle" data-id="' + b.id + '">' +
        (b.status === "open" ? "Close" : "Reopen") + "</button>"
      ];
    });

    return U.head("Branch Network", "Physical presence across Nigeria, the United Kingdom and China.",
      '<button class="btn btn-gold btn-sm" data-act="branchNew">+ Add branch</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Branches", String(st.branches.length), "Domestic & representative", "emerald") +
      U.kpi("Countries", String(new Set(st.branches.map(b => b.country)).size), "Nigeria · UK · China", "gold") +
      U.kpi("Open branches", String(st.branches.filter(b => b.status === "open").length), "Operating today", "emerald") +
      U.kpi("Head office", "Lagos", "Global Pilgrim House, VI", "gold") +
      "</div>" +
      card("Branch Directory", "Operational footprint",
        U.table([
          { label: "Branch" }, { label: "City" }, { label: "Country" },
          { label: "Staff", align: "right" }, { label: "Status" }, { label: "" }
        ], rows, "No branches configured."));
  };

  GP.actions.branchNew = function () {
    const d = GP.dialog({
      title: "Add branch",
      body: '<form data-form="branchNew">' +
        U.field("Branch name", U.input("brName", { placeholder: "Ibadan Branch" })) +
        U.field("City", U.input("brCity", { placeholder: "Ibadan" })) +
        U.field("Country", U.input("brCountry", { value: "Nigeria" })) +
        '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn-gold btn-sm">Add branch</button></div></form>'
    });
    d.querySelector("[data-cancel]").onclick = () => d.closeDialog();
  };

  GP.actions["form:branchNew"] = function (f) {
    const st = S();
    const name = f.querySelector("#brName").value.trim();
    const city = f.querySelector("#brCity").value.trim();
    if (!name || !city) throw new Error("Branch name and city are required.");
    st.branches.push({
      id: GP.uid("BR"), name, city, country: f.querySelector("#brCountry").value.trim() || "Nigeria",
      code: "GP-" + city.slice(0, 3).toUpperCase() + "-" + String(st.branches.length + 1).padStart(3, "0"),
      status: "open"
    });
    GP.audit("ADM-001", "BRANCH_ADDED", name + " · " + city);
    GP.save(true);
    const d = document.querySelector(".modal.open"); if (d) d.remove();
    GP.toast("Branch added.");
    GP.render();
  };

  GP.actions.branchToggle = function (el) {
    const st = S();
    const b = st.branches.find(x => x.id === el.dataset.id);
    if (!b) return;
    b.status = b.status === "open" ? "closed" : "open";
    GP.audit("ADM-001", "BRANCH_STATUS", b.name + " → " + b.status);
    GP.save(true);
    GP.render();
  };

  /* ==================================================================== */
  /* COMPLIANCE                                                           */
  /* ==================================================================== */
  GP.pages.compliance = function () {
    const st = S();
    const open = st.alerts.filter(a => a.status === "open");
    const alertRows = st.alerts.map(a => [
      '<div style="font-size:12.5px"><b>' + esc(a.title) + "</b></div>" +
      '<div class="tiny muted">' + GP.fmtDate(a.at, true) + "</div>",
      esc(a.detail),
      U.badge(a.level),
      U.badge(a.status),
      a.status === "open" ? '<button class="btn btn-emerald btn-xs" data-act="alertResolve" data-id="' + a.id + '">Resolve</button>' : '<span class="tiny muted">Closed</span>'
    ]);

    const highValue = st.transactions.filter(t => t.amount >= st.settings.dualAuthThreshold);

    return U.head("Compliance & Fraud", "Real-time monitoring, limit enforcement and sanctions screening.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Re-run rules</button>' +
      '<button class="btn btn-danger btn-sm" data-act="emergencyLock">Emergency lock</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Open alerts", String(open.length), "Requires action", open.length ? "red" : "emerald") +
      U.kpi("Dual-auth threshold", M(st.settings.dualAuthThreshold, "NGN"), "Maker–checker enforced", "gold") +
      U.kpi("High-value transactions", String(highValue.length), "Above threshold", "gold") +
      U.kpi("Fraud monitoring", st.settings.fraudMonitoring ? "ACTIVE" : "OFF", "Velocity · geo · device", st.settings.fraudMonitoring ? "emerald" : "red") +
      "</div>" +
      card("Fraud & Risk Alerts", "Live rule engine output",
        U.table([
          { label: "Alert" }, { label: "Detail" }, { label: "Severity" }, { label: "Status" }, { label: "" }
        ], alertRows, "No alerts raised.")) +
      '<div class="dash-grid" style="margin-top:16px">' +
      card("Transaction Limits", "Automatic enforcement at posting",
        '<form data-form="limits">' +
        U.field("Per-transaction limit (NGN)", U.input("lmPerTx", { type: "number", value: "5000000" })) +
        U.field("Daily customer limit (NGN)", U.input("lmDaily", { type: "number", value: "20000000" })) +
        U.field("Dual authorisation threshold (NGN)", U.input("lmDual", { type: "number", value: st.settings.dualAuthThreshold })) +
        U.field("Checker PIN", U.input("lmPin", { type: "password", value: st.admin.checkerPin })) +
        '<button class="btn btn-gold btn-sm" type="submit">Save limits</button></form>') +
      card("Control Framework", "Non-negotiable security controls",
        '<div class="mini-list">' +
        [
          ["Hardware security keys / MFA", st.admin.mfa],
          ["Role-based permissions", true],
          ["Maker–checker approval", st.settings.makerChecker],
          ["No self-approval", true],
          ["Dual authorisation for high-value credits", true],
          ["Encrypted customer information", true],
          ["Session & device monitoring", st.settings.sessionMonitoring],
          ["IP restrictions / PAM", st.settings.ipRestriction],
          ["Immutable audit trails", true],
          ["Real-time fraud alerts", st.settings.fraudMonitoring],
          ["Automatic limit enforcement", true],
          ["Emergency admin revocation", true]
        ].map(c => '<div class="mini-row"><span class="lbl">' + c[0] + '</span><span class="val ' +
          (c[1] ? "green" : "red") + '">' + (c[1] ? "ENABLED" : "DISABLED") + "</span></div>").join("") + "</div>") +
      "</div>" +
      card("Sanctions & Watchlist Screening", "Screened on onboarding and every outbound payment",
        U.table(["List", "Coverage", "Last sync", "Status"], [
          ["OFAC SDN", "Global", "Today 06:00", '<span class="badge green">Clear</span>'],
          ["UN Consolidated", "Global", "Today 06:00", '<span class="badge green">Clear</span>'],
          ["EU Restrictive Measures", "Europe", "Today 06:00", '<span class="badge green">Clear</span>'],
          ["CBN Blacklist", "Nigeria", "Today 06:00", '<span class="badge green">Clear</span>'],
          ["NFIU STR Register", "Nigeria", "Today 06:00", '<span class="badge amber">1 under review</span>']
        ], "No screening data."));
  };

  GP.actions.alertResolve = function (el) {
    const st = S();
    const a = st.alerts.find(x => x.id === el.dataset.id);
    if (!a) return;
    a.status = "reviewed";
    GP.audit("ADM-001", "ALERT_RESOLVED", a.title + " · " + a.id);
    GP.save(true);
    GP.toast("Alert marked reviewed.");
    GP.render();
  };

  GP.actions["form:limits"] = function (f) {
    const st = S();
    const pin = f.querySelector("#lmPin").value;
    if (pin !== st.admin.checkerPin) throw new Error("Invalid checker PIN.");
    st.settings.dualAuthThreshold = Number(f.querySelector("#lmDual").value) || 1000000;
    st.settings.perTxLimit = Number(f.querySelector("#lmPerTx").value) || 5000000;
    st.settings.dailyLimit = Number(f.querySelector("#lmDaily").value) || 20000000;
    GP.audit("ADM-001", "LIMITS_UPDATED", "Dual-auth " + M(st.settings.dualAuthThreshold, "NGN"));
    GP.save(true);
    GP.toast("Limits updated.");
    GP.render();
  };

  GP.actions.emergencyLock = function () {
    GP.confirm("Emergency lock", "This immediately revokes all administrator sessions, freezes outbound movement and raises a critical alert. Continue?", () => {
      const st = S();
      st.settings.emergencyLock = true;
      st.settings.autoSettlement = false;
      st.alerts.unshift({
        id: GP.uid("ALR"), level: "high", title: "Emergency administrator lock",
        detail: "Emergency revocation executed. All admin sessions invalidated and outbound movement frozen.",
        at: GP.now(), status: "open", customerId: null
      });
      GP.audit("ADM-001", "EMERGENCY_LOCK", "Emergency administrator access revocation executed");
      GP.notify("Emergency lock engaged", "Outbound movement frozen. Review and re-authorise.");
      GP.save(true);
      GP.toast("Emergency lock engaged.", "err");
      GP.render();
    }, true);
  };

  /* ==================================================================== */
  /* AUDIT TRAIL                                                          */
  /* ==================================================================== */
  GP.pages.audit = function () {
    const st = S();
    const rows = st.audit.slice(0, 120).map(a => [
      '<span class="tiny mono">' + esc(a.id) + "</span>",
      '<span class="tiny mono">' + GP.fmtDate(a.at, true) + "</span>",
      '<b style="font-size:12px">' + esc(a.actor) + "</b>",
      '<span class="badge gold">' + esc(a.action) + "</span>",
      '<span class="small">' + esc(a.detail) + "</span>",
      '<span class="tiny mono muted">' + esc(a.ip || "—") + "</span>"
    ]);

    return U.head("Immutable Audit Trail", "Append-only record of every administrative and system action. Entries cannot be edited or deleted.",
      '<button class="btn btn-ghost btn-sm" data-act="auditExport">Export log</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Audit entries", String(st.audit.length), "Append-only", "emerald") +
      U.kpi("Administrator actions", String(st.audit.filter(a => String(a.actor).indexOf("ADM") === 0).length), "Human-initiated", "gold") +
      U.kpi("System events", String(st.audit.filter(a => a.actor === "SYSTEM").length), "Automated controls", "gold") +
      U.kpi("Retention", "7 years", "Regulatory minimum", "emerald") +
      "</div>" +
      card("Audit Log", "Newest first · tamper-evident",
        U.table([
          { label: "Entry" }, { label: "Timestamp" }, { label: "Actor" },
          { label: "Action" }, { label: "Detail" }, { label: "Source IP" }
        ], rows, "No audit entries."));
  };

  GP.actions.auditExport = function () {
    const st = S();
    const csv = "id,timestamp,actor,action,detail,ip\n" + st.audit.map(a =>
      [a.id, a.at, a.actor, a.action, '"' + String(a.detail).replace(/"/g, '""') + '"', a.ip].join(",")).join("\n");
    GP.download("global-pilgrim-audit-log.csv", csv);
  };

  /* ==================================================================== */
  /* WALLETS & MINING                                                     */
  /* ==================================================================== */
  GP.pages.wallets = function () {
    const st = S();
    const folders = st.walletFolders || [];
    const totalMined = st.wallets.reduce((s, w) => s + Number(w.mined || 0), 0);

    const rows = st.wallets.map(w => [
      '<div style="font-size:12.5px"><b>' + esc(w.country) + "</b></div>" +
      '<div class="tiny muted mono">' + esc(w.id) + "</div>",
      '<span class="badge gold">' + esc(w.currency) + "</span>",
      '<span class="mono tiny">' + esc(w.address) + "</span>",
      '<span class="badge blue">' + esc(w.network || "6G-001") + "</span>",
      '<span class="mono">' + Number(w.mined || 0) + "</span>",
      '<span class="tiny muted">' + (w.lastMined ? GP.fmtDate(w.lastMined, true) : "Never") + "</span>",
      '<button class="btn btn-emerald btn-xs" data-act="walletMine" data-id="' + w.id + '">Mine ' + (w.rate || 50) + " " + esc(w.currency) + "</button>"
    ]);

    return U.head("Wallets & Mining", "Each wallet mines 50 units of its country currency into the matching domiciliary account and folder.",
      '<button class="btn btn-gold btn-sm" data-act="walletNew">+ Create wallet</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Wallets", String(st.wallets.length), "Country-specific addresses", "emerald") +
      U.kpi("Total mined", String(totalMined), "Units across wallets", "gold") +
      U.kpi("Mining folders", String(folders.length), "Auto-created per country", "emerald") +
      U.kpi("Yield per mine", "50 units", "Credited to domicile balance", "gold") +
      "</div>" +
      card("Wallet Addresses", "Mined to separate folders by country and currency",
        U.table([
          { label: "Country" }, { label: "Currency" }, { label: "Address" },
          { label: "Network" }, { label: "Mined", align: "right" }, { label: "Last mine" }, { label: "" }
        ], rows, "No wallets created.")) +
      '<div class="dash-grid" style="margin-top:16px">' +
      card("Mining Folders", "Separate folder per country wallet",
        folders.length ? '<div class="mini-list">' + folders.map(f =>
          '<div class="mini-row"><span class="lbl">📁 ' + esc(f) + '</span><span class="val green">ACTIVE</span></div>').join("") + "</div>"
          : U.empty("Folders are created automatically on first mine.")) +
      card("Network Routing", "Vacuum satellite network always on",
        '<div class="mini-list">' +
        [["SAT-001", "Vacuum orbit uplink · always on"], ["6G-001", "Terrestrial 6G backhaul"],
          ["5G-001", "Densified 5G edge"], ["4G-001", "LTE fallback"], ["3G-001", "Legacy fallback"],
          ["2G-001", "Rural coverage"], ["WI-FI", "Branch local mesh"], ["BLUETOOTH", "Device pairing"],
          ["INFRARED", "Proximity relay"], ["ETHERNET", "Core backbone"]]
          .map(n => '<div class="mini-row"><span class="lbl">' + n[0] + '</span><span class="val">' + n[1] + "</span></div>").join("") + "</div>") +
      "</div>";
  };

  GP.actions.walletMine = function (el) {
    const w = S().wallets.find(x => x.id === el.dataset.id);
    if (!w) return;
    const cid = GP.session.role === "admin" ? "CUS-0001" : GP.session.id;
    const res = GP.mineWallet(w.id, cid);
    GP.toast(res.amount + " " + res.currency + " mined into " + res.account.number + " · folder " + res.folder);
    GP.render();
  };

  GP.actions.walletNew = function () {
    const d = GP.dialog({
      title: "Create wallet",
      sub: "A dedicated address and folder are provisioned per country",
      body: '<form data-form="walletNew">' +
        U.field("Country", U.select("wnCountry", Object.keys(GP.CUR).map(c => ({ value: c, label: GP.CUR[c].country + " · " + c })))) +
        U.field("Network", U.select("wnNet", ["SAT-001", "6G-001", "5G-001", "4G-001", "3G-001", "2G-001"])) +
        U.field("Yield per mine", U.input("wnRate", { type: "number", value: "50" })) +
        '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn-gold btn-sm">Create wallet</button></div></form>'
    });
    d.querySelector("[data-cancel]").onclick = () => d.closeDialog();
  };

  GP.actions["form:walletNew"] = function (f) {
    const st = S();
    const cur = f.querySelector("#wnCountry").value;
    const net = f.querySelector("#wnNet").value;
    const rate = Number(f.querySelector("#wnRate").value) || 50;
    const country = GP.CUR[cur].country;
    const addr = "GP" + cur + "-" + Math.random().toString(16).slice(2, 10) + "-" + Math.random().toString(16).slice(2, 6).toUpperCase() + "-" + cur.slice(0, 2);
    st.wallets.push({ id: GP.uid("WAL"), currency: cur, country, address: addr, mined: 0, rate, network: net });
    st.walletFolders = st.walletFolders || [];
    const folder = country + " — " + cur;
    if (!st.walletFolders.includes(folder)) st.walletFolders.push(folder);
    GP.audit("ADM-001", "WALLET_CREATED", addr + " · " + country);
    GP.save(true);
    const d = document.querySelector(".modal.open"); if (d) d.remove();
    GP.toast("Wallet created in folder " + folder + ".");
    GP.render();
  };

  /* ==================================================================== */
  /* CARDS                                                                */
  /* ==================================================================== */
  GP.pages.cards = function () {
    const st = S();
    const cards = GP.session.role === "admin" ? st.cards : st.cards.filter(c => c.customerId === GP.session.id);
    const grid = cards.length ? '<div class="grid3">' + cards.map(c => {
      const cust = GP.customer(c.customerId);
      return '<div><div class="vcard"><div class="vcard-top"><div class="vcard-chip"></div>' +
        '<div class="vcard-brand">' + esc(c.brand) + "</div></div>" +
        '<div class="vcard-num">' + esc(c.number) + "</div>" +
        '<div class="vcard-meta"><div>Card holder<b>' + esc(cust ? cust.name : "—") + "</b></div>" +
        "<div>Expires<b>" + esc(c.expiry) + "</b></div>" +
        "<div>CVV<b>" + esc(c.cvv) + "</b></div></div></div>" +
        '<div class="flex between mt8" style="align-items:center">' +
        '<span class="tiny mono muted">BIN ' + esc(c.bin) + " · " + esc(c.serial) + "</span>" + U.badge(c.status) + "</div>" +
        '<div class="flex gap6 mt8">' +
        '<button class="btn btn-ghost btn-xs" data-act="cardReveal" data-id="' + c.id + '">Details</button>' +
        '<button class="btn ' + (c.status === "active" ? "btn-danger" : "btn-emerald") + ' btn-xs" data-act="cardFreeze" data-id="' + c.id + '">' +
        (c.status === "active" ? "Freeze" : "Unfreeze") + "</button></div></div>";
    }).join("") + "</div>" : U.empty("No cards issued.");

    return U.head("Card Management", "Virtual Visa, Mastercard and Verve cards with BIN, serial and network identifiers.",
      '<button class="btn btn-gold btn-sm" data-act="cardNew">+ Issue virtual card</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Cards issued", String(cards.length), "Virtual debit", "emerald") +
      U.kpi("Active cards", String(cards.filter(c => c.status === "active").length), "Ready to transact", "gold") +
      U.kpi("Brands", "3", "Visa · Mastercard · Verve", "emerald") +
      U.kpi("Networks", "SAT · 6G · 5G", "Serial encoded", "gold") +
      "</div>" +
      card("Issued Cards", "Tap details to view BIN, serial and limits", grid) +
      '<div class="dash-grid" style="margin-top:16px">' +
      card("Issuance Parameters", "Scheme configuration",
        '<div class="mini-list">' +
        [["Visa BIN", "453911"], ["Mastercard BIN", "541277"], ["Verve BIN", "506199"],
          ["Serial range", "2G-001 → 6G-001"], ["Card type", "Virtual debit"],
          ["3-D Secure", "Enabled"], ["PayPal", "Linked"], ["Google Pay", "Tokenised"],
          ["Western Union", "Receive enabled"]]
          .map(r => '<div class="mini-row"><span class="lbl">' + r[0] + '</span><span class="val">' + r[1] + "</span></div>").join("") + "</div>") +
      card("Card Controls", "Per-card risk settings",
        U.stat("Daily ATM limit", M(150000, "NGN")) +
        U.stat("Daily POS limit", M(500000, "NGN")) +
        U.stat("International use", "Enabled on request", "green") +
        U.stat("Contactless", "Enabled") +
        U.stat("Online payments", "3-D Secure required") +
        '<div class="notice" style="margin-top:12px">Freezing a card blocks all authorisations instantly while preserving the underlying account balance.</div>') +
      "</div>";
  };

  GP.actions.cardNew = function () {
    const st = S();
    const customers = st.customers.filter(c => c.status === "active");
    const d = GP.dialog({
      title: "Issue virtual card",
      sub: "Visa, Mastercard or Verve · instantly provisioned",
      body: '<form data-form="cardNew">' +
        U.field("Customer", U.select("cnCust", customers.map(c => ({ value: c.id, label: c.name })))) +
        U.field("Brand", U.select("cnBrand", ["Visa", "Mastercard", "Verve"])) +
        U.field("Currency", U.select("cnCur", Object.keys(GP.CUR))) +
        U.field("Serial network", U.select("cnSerial", ["2G-001", "3G-001", "4G-001", "5G-001", "6G-001"])) +
        '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn-gold btn-sm">Issue card</button></div></form>'
    });
    d.querySelector("[data-cancel]").onclick = () => d.closeDialog();
  };

  GP.actions["form:cardNew"] = function (f) {
    const st = S();
    const brand = f.querySelector("#cnBrand").value;
    const cur = f.querySelector("#cnCur").value;
    const serial = f.querySelector("#cnSerial").value;
    const bin = brand === "Visa" ? "453911" : brand === "Mastercard" ? "541277" : "506199";
    const rnd = () => String(Math.floor(1000 + Math.random() * 9000));
    const num = bin + " " + rnd() + " " + rnd() + " " + rnd();
    st.cards.push({
      id: GP.uid("CRD"), customerId: f.querySelector("#cnCust").value, brand,
      type: "Virtual Debit", currency: cur, number: num,
      cvv: String(Math.floor(100 + Math.random() * 900)),
      expiry: String(1 + Math.floor(Math.random() * 12)).padStart(2, "0") + "/" + String(28 + Math.floor(Math.random() * 4)),
      bin, serial, status: "active", balance: 0, createdAt: GP.now()
    });
    GP.audit("ADM-001", "CARD_ISSUED", brand + " · " + cur + " · " + serial);
    GP.save(true);
    const d = document.querySelector(".modal.open"); if (d) d.remove();
    GP.toast(brand + " virtual card issued.");
    GP.render();
  };

  GP.actions.cardFreeze = function (el) {
    const st = S();
    const c = st.cards.find(x => x.id === el.dataset.id);
    if (!c) return;
    c.status = c.status === "active" ? "frozen" : "active";
    GP.audit("ADM-001", "CARD_STATUS", c.id + " → " + c.status);
    GP.save(true);
    GP.toast("Card " + c.status + ".");
    GP.render();
  };

  GP.actions.cardReveal = function (el) {
    const c = S().cards.find(x => x.id === el.dataset.id);
    if (!c) return;
    const cust = GP.customer(c.customerId);
    const d = GP.dialog({
      title: c.brand + " · " + c.type,
      sub: "Card credentials and scheme data",
      body: '<div class="vcard" style="margin-bottom:16px"><div class="vcard-top"><div class="vcard-chip"></div>' +
        '<div class="vcard-brand">' + esc(c.brand) + "</div></div>" +
        '<div class="vcard-num">' + esc(c.number) + "</div>" +
        '<div class="vcard-meta"><div>Card holder<b>' + esc(cust ? cust.name : "—") + "</b></div>" +
        "<div>Expires<b>" + esc(c.expiry) + "</b></div><div>CVV<b>" + esc(c.cvv) + "</b></div></div></div>" +
        U.stat("Card ID", esc(c.id)) + U.stat("BIN", esc(c.bin)) + U.stat("Serial", esc(c.serial)) +
        U.stat("Currency", esc(c.currency)) + U.stat("Status", esc(c.status)) +
        U.stat("Linked balance", M(c.balance, c.currency)) +
        '<div class="notice blue" style="margin-top:12px">Credentials are masked in production and released only after step-up authentication.</div>',
      actions: '<button class="btn btn-gold btn-sm" data-close2>Close</button>'
    });
    d.querySelector("[data-close2]").onclick = () => d.closeDialog();
  };

  /* ==================================================================== */
  /* SETTINGS                                                             */
  /* ==================================================================== */
  GP.pages.settings = function () {
    const st = S();
    const s = st.settings;
    const toggle = (id, label, on, hint) =>
      '<div class="mini-row"><span class="lbl"><span><b style="color:var(--text)">' + label + "</b>" +
      (hint ? '<div class="tiny muted">' + hint + "</div>" : "") + "</span></span>" +
      '<span class="val ' + (on ? "green" : "red") + '">' + (on ? "ON" : "OFF") + "</span></div>";

    return U.head("Platform Settings", "Institution profile, security posture and session governance.",
      '<button class="btn btn-ghost btn-sm" data-act="reset">Reset demo data</button>') +
      '<div class="dash-grid">' +
      card("Institution Profile", "Core banking identifiers",
        '<form data-form="settings">' +
        U.field("Bank name", U.input("stName", { value: s.bankName })) +
        U.field("SWIFT / BIC", U.input("stSwift", { value: s.swift })) +
        U.field("Bank code", U.input("stCode", { value: s.code })) +
        U.field("Base currency", U.select("stBase", Object.keys(GP.CUR), s.baseCurrency)) +
        U.field("Dual authorisation threshold (NGN)", U.input("stDual", { type: "number", value: s.dualAuthThreshold })) +
        '<button class="btn btn-gold btn-sm" type="submit">Save settings</button></form>') +
      card("Security Posture", "Non-negotiable controls",
        '<div class="mini-list">' +
        toggle("mc", "Maker–checker approval", s.makerChecker, "Two-person rule on all credits") +
        toggle("fm", "Real-time fraud monitoring", s.fraudMonitoring, "Velocity, geo and device rules") +
        toggle("sm", "Session & device monitoring", s.sessionMonitoring, "Concurrent session detection") +
        toggle("ip", "IP restrictions / PAM", s.ipRestriction, "Privileged access management") +
        toggle("as", "Automatic settlement", s.autoSettlement, "T+0 intraday cycles") +
        toggle("rt", "Robot trading", s.robotTrading, "6-second market cycle") +
        "</div>" +
        '<div class="notice" style="margin-top:14px">Emergency administrator access revocation is available from Compliance and takes effect immediately.</div>') +
      "</div>" +
      '<div class="dash-grid">' +
      card("Administrator", "Super administrator profile",
        U.stat("Name", esc(st.admin.name)) +
        U.stat("Alias", esc(st.admin.alias)) +
        U.stat("Email", esc(st.admin.email)) +
        U.stat("Role", esc(st.admin.role)) +
        U.stat("MFA / hardware key", st.admin.mfa ? "ENABLED" : "DISABLED", st.admin.mfa ? "green" : "red") +
        U.stat("Last login", GP.fmtDate(st.admin.lastLogin, true))) +
      card("Active Sessions", "Device and location monitoring",
        '<div class="mini-list">' + st.sessions.slice(0, 6).map(sn =>
          '<div class="mini-row"><span class="lbl"><span><b style="color:var(--text)">' + esc(sn.device) + "</b>" +
          '<div class="tiny muted">' + esc(sn.ip) + " · " + esc(sn.location) + " · " + GP.fmtDate(sn.at, true) + "</div></span></span>" +
          '<span class="val ' + (sn.current ? "green" : "") + '">' + (sn.current ? "CURRENT" : "ACTIVE") + "</span></div>").join("") + "</div>") +
      "</div>" +
      card("Role-Based Permission Matrix", "Least-privilege access across the platform",
        U.table(["Capability", "Super Admin", "Operations", "Compliance", "Teller"], [
          ["View balances & statements", "✓", "✓", "✓", "✓"],
          ["Initiate credits / debits", "✓", "✓", "—", "✓"],
          ["Approve transactions", "✓", "—", "✓", "—"],
          ["Freeze / restrict accounts", "✓", "✓", "✓", "—"],
          ["Manage limits", "✓", "—", "✓", "—"],
          ["Post journal entries", "✓", "✓", "—", "—"],
          ["View audit trail", "✓", "—", "✓", "—"],
          ["Emergency revocation", "✓", "—", "✓", "—"]
        ], "No roles configured."));
  };

  GP.actions["form:settings"] = function (f) {
    const st = S();
    st.settings.bankName = f.querySelector("#stName").value.trim() || st.settings.bankName;
    st.settings.swift = f.querySelector("#stSwift").value.trim() || st.settings.swift;
    st.settings.code = f.querySelector("#stCode").value.trim() || st.settings.code;
    st.settings.baseCurrency = f.querySelector("#stBase").value;
    st.settings.dualAuthThreshold = Number(f.querySelector("#stDual").value) || 1000000;
    GP.audit("ADM-001", "SETTINGS_UPDATED", st.settings.bankName + " · dual-auth " + M(st.settings.dualAuthThreshold, "NGN"));
    GP.save(true);
    GP.toast("Settings saved.");
    GP.render();
  };
})();
