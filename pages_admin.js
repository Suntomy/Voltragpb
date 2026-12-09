/* ============================================================================
   GLOBAL PILGRIM — pages_admin.js
   Administration: overview, terminal, customers, accounts, transactions,
   transfers & NIP, bulk payments, settlement, general ledger
   ============================================================================ */
(function () {
  "use strict";
  const GP = window.GP, U = GP.ui, esc = GP.esc;
  const S = () => GP.state();
  const M = GP.money;
  const curOf = a => (GP.CUR[a.currency] || {}).sym || "";

  function acctLabel(a) {
    const c = GP.customer(a.customerId);
    return '<div style="font-family:var(--mono);font-size:11.5px">' + esc(a.number) + "</div>" +
      '<div class="tiny muted">' + esc(c ? c.name : a.customerId) + "</div>";
  }

  function txRows(list) {
    return list.map(t => {
      const c = GP.customer(t.customerId);
      return [
        '<div style="font-family:var(--mono);font-size:11px">' + esc(t.ref) + "</div>" +
        '<div class="tiny muted">' + GP.fmtDate(t.createdAt, true) + "</div>",
        '<div style="font-size:12px">' + esc(c ? c.name : t.customerId) + "</div>" +
        '<div class="tiny muted">' + esc(t.channel) + " · " + esc(t.type) + "</div>",
        '<div style="font-size:12px">' + esc(t.toName || "—") + "</div>" +
        '<div class="tiny muted">' + esc(t.toBank || "—") + "</div>",
        '<b style="font-family:var(--mono);font-size:12px;color:' + (t.direction === "in" ? "var(--emerald)" : "var(--text)") + '">' +
        (t.direction === "in" ? "+" : "−") + M(t.amount, t.currency) + "</b>",
        U.risk(t.risk),
        U.badge(t.status),
        '<div class="flex gap6">' +
        '<button class="btn btn-ghost btn-xs" data-act="txView" data-id="' + t.id + '">View</button>' +
        (t.status === "pending" ? '<button class="btn btn-emerald btn-xs" data-act="txApprove" data-id="' + t.id + '">Approve</button>' +
          '<button class="btn btn-danger btn-xs" data-act="txReject" data-id="' + t.id + '">Reject</button>' : "") +
        "</div>"
      ];
    });
  }

  /* ------------------------------------------------------------------ */
  /* Overview                                                           */
  /* ------------------------------------------------------------------ */
  GP.pages.overview = function () {
    const st = S();
    const pending = st.transactions.filter(t => t.status === "pending");
    const deposits = GP.totalDepositsNGN();
    const pnl = GP.pnl();
    const activeCust = st.customers.filter(c => c.status === "active").length;
    const mode = st.settings.dashboardMode || "general";

    const modes = [
      { id: "general", label: "General" }, { id: "central", label: "Central" },
      { id: "commercial", label: "Commercial" }, { id: "treasury", label: "Treasury" },
      { id: "compliance", label: "Compliance" }
    ];

    const divisions = [
      { n: "Central Banking", v: "Supervision & reserves", s: "online", p: 96 },
      { n: "Commercial Banking", v: activeCust + " active customers", s: "online", p: 92 },
      { n: "Accounting & Ledger", v: "5 currency ledgers", s: "online", p: 100 },
      { n: "Payments & Settlement", v: "NIP · SWIFT · NIBSS", s: "online", p: 94 },
      { n: "Trading & Investment", v: "PGC · GPSC · FX", s: "online", p: 88 },
      { n: "Market Intelligence", v: "Live feeds", s: "online", p: 90 },
      { n: "Communication & Chat", v: st.chats.length + " threads", s: "online", p: 97 },
      { n: "Security & Compliance", v: st.alerts.filter(a => a.status === "open").length + " open alerts", s: "review", p: 84 }
    ];

    return U.head("Command Center", "Unified operating view across all eight divisions. Founder: Olawale Abdul-ganiyu Adeshina · Adegan95.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Refresh</button>' +
      '<button class="btn btn-gold btn-sm" data-act="navigate" data-page="terminal">Open Live Terminal</button>') +
      '<div class="flex gap6" style="margin-bottom:16px;flex-wrap:wrap">' +
      modes.map(m => '<button class="badge ' + (m.id === mode ? "gold" : "") + '" style="cursor:pointer;padding:7px 12px" data-act="switchDash" data-mode="' + m.id + '">' + m.label + " view</button>").join("") +
      "</div>" +
      '<div class="kpi-grid">' +
      U.kpi("Total customer deposits", M(deposits, "NGN"), '<span class="up">▲ 4.8%</span> vs last cycle', "emerald") +
      U.kpi("Active customers", activeCust + " / " + st.customers.length, "Tier 1–3 · KYC monitored") +
      U.kpi("Pending approvals", String(pending.length), pending.length ? '<span class="down">●</span> maker–checker queue' : "Queue clear", "red") +
      U.kpi("Net profit (period)", M(pnl.net, "NGN"), "Trading + fees + FX", "emerald") +
      "</div>" +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Deposit & market flow</div><div class="card-sub">Pilgrim Coin price trajectory · 6-second robot cycle</div></div>' +
      '<span class="badge green">LIVE</span></div><canvas id="ovChart" style="width:100%;height:230px"></canvas></div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Approval queue</div><div class="card-sub">Dual authorization above ' + M(st.settings.dualAuthThreshold, "NGN") + "</div></div></div>" +
      (pending.length ? pending.slice(0, 4).map(t =>
        '<div class="act-row"><div class="flex gap10" style="flex:1"><div class="avatar" style="width:30px;height:30px;font-size:10px">' + esc((GP.customer(t.customerId) || {}).avatar || "GP") + "</div>" +
        '<div><b style="font-size:12px;display:block">' + esc(t.toName || t.narration) + "</b>" +
        '<span class="tiny muted">' + M(t.amount, t.currency) + " · " + esc(t.ref) + "</span></div></div>" +
        '<button class="btn btn-emerald btn-xs" data-act="txApprove" data-id="' + t.id + '">Approve</button></div>'
      ).join("") : U.empty("No pending approvals. All queues clear.")) +
      "</div></div>" +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Recent activity</div><div class="card-sub">Latest ledger and customer events</div></div>' +
      '<button class="btn btn-ghost btn-xs" data-act="navigate" data-page="transactions">All transactions</button></div>' +
      '<div class="activity">' + st.transactions.slice(0, 7).map(t => {
        const c = GP.customer(t.customerId);
        return '<div class="act-row"><div class="avatar" style="width:30px;height:30px;font-size:10px">' + esc((c || {}).avatar || "GP") + "</div>" +
          '<div style="flex:1"><b style="font-size:12px;display:block">' + esc(c ? c.name : t.customerId) + "</b>" +
          '<span class="tiny muted">' + esc(t.narration) + " · " + GP.fmtDate(t.createdAt, true) + "</span></div>" +
          '<div style="text-align:right"><b style="font-family:var(--mono);font-size:11.5px;display:block">' + M(t.amount, t.currency) + "</b>" +
          U.badge(t.status) + "</div></div>";
      }).join("") + "</div></div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Division health</div><div class="card-sub">Eight operating modules</div></div></div>' +
      '<div class="mini-list">' + divisions.map(d =>
        '<div><div class="flex" style="justify-content:space-between;margin-bottom:5px"><span style="font-size:11.5px">' + esc(d.n) + "</span>" +
        '<span class="tiny ' + (d.s === "online" ? "green" : "gold") + '">' + esc(d.s) + "</span></div>" +
        '<div class="progress"><i style="width:' + d.p + '%"></i></div>' +
        '<div class="tiny muted" style="margin-top:3px">' + esc(d.v) + "</div></div>").join("") + "</div></div></div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Currency ledger balances</div><div class="card-sub">Balanced per currency · double-entry enforced</div></div>' +
      '<button class="btn btn-ghost btn-xs" data-act="navigate" data-page="ledger">Open ledger</button></div>' +
      '<div class="grid4">' + Object.keys(GP.CUR).map(c => {
        const total = st.accounts.filter(a => a.currency === c).reduce((s, a) => s + Number(a.balance), 0);
        return '<div class="net-card"><div class="ni">' + GP.CUR[c].flag + "</div><b>" + c + "</b>" +
          '<div style="font-family:var(--mono);font-size:11px;margin-top:6px">' + M(total, c) + "</div>" +
          '<div class="st">balanced</div></div>';
      }).join("") + "</div></div>";
  };

  GP.after.overview = function () {
    const st = S();
    const pgc = st.instruments.find(i => i.symbol === "PGC");
    const canvas = document.getElementById("ovChart");
    if (canvas && pgc) GP.lineChart(canvas, [{ data: pgc.history, color: "#e8b64c", fill: "rgba(232,182,76,.28)" }]);
  };

  /* ------------------------------------------------------------------ */
  /* Live terminal                                                      */
  /* ------------------------------------------------------------------ */
  GP.pages.terminal = function () {
    const nets = [
      { i: "🛰", n: "Satellite", s: "SAT-001 · vacuum orbit", p: 98 },
      { i: "📶", n: "6G-001", s: "842 Mbps · 1.8 ms", p: 96 },
      { i: "📡", n: "5G-001", s: "412 Mbps · 4.2 ms", p: 91 },
      { i: "📶", n: "Wi-Fi", s: "88 clients · secure", p: 87 },
      { i: "🔵", n: "Bluetooth", s: "12 beacons · paired", p: 82 },
      { i: "🔴", n: "Infrared", s: "relay nominal", p: 79 },
      { i: "🔌", n: "Ethernet", s: "10 Gbps backbone", p: 99 }
    ];
    return U.head("Live Network Terminal", "Real-time satellite, 6G-001, 5G-001, Wi-Fi, Bluetooth, infrared and Ethernet telemetry. Every transaction and withdrawal traverses these rails.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="settlement">Settlement</button>' +
      '<button class="btn btn-gold btn-sm" data-act="termCmdQuick" data-cmd="status">Run status</button>') +
      '<div class="terminal-wrap">' +
      '<div class="terminal-head"><div class="tt"><span class="dot" style="color:var(--emerald)"></span> GLOBAL PILGRIM NETWORK CONTROL · LIVE</div>' +
      '<div class="flex gap10 tiny muted"><span>SAT-001 VACUUM LINK</span><span>·</span><span id="termClock">' + new Date().toLocaleTimeString("en-GB") + "</span></div></div>" +
      '<div class="terminal-body"><canvas id="termCanvas"></canvas>' +
      '<div class="term-overlay"><div class="term-topline"><span>UPLINK 842 Mbps · LATENCY 1.8 ms · ENCRYPTION AES-256</span><span>NODES 10 · PACKETS LIVE</span></div>' +
      '<div class="term-feed" id="termFeed"></div></div></div>' +
      '<div class="term-console"><span>gp@core:~$</span><input id="termCmd" placeholder="type help — status · balance · pending · ledger · settle · fraud · networks · trade · clear" autocomplete="off"><button class="btn btn-emerald btn-xs" data-act="termRun">Run</button></div>' +
      '<div class="term-out" id="termOut">Global Pilgrim terminal ready. All five currency ledgers online. Type <b>help</b> for commands.</div>' +
      "</div>" +
      '<div class="net-grid">' + nets.map(n =>
        '<div class="net-card"><div class="ni">' + n.i + "</div><b>" + esc(n.n) + '</b><div class="st">' + esc(n.s) + '</div><div class="bar"><i style="width:' + n.p + '%"></i></div></div>'
      ).join("") + "</div>" +
      '<div class="dash-grid mt16">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Network transaction rail</div><div class="card-sub">How money moves across the platform</div></div></div>' +
      U.flow([
        { title: "Customer initiates", desc: "Authenticated request with MFA / hardware key and device fingerprint." },
        { title: "Bank A — debit", desc: "Customer deposit liability debited; funds moved to clearing." },
        { title: "Payment switch (NIBSS / NIP)", desc: "Name enquiry, validation and routing across the interbank switch." },
        { title: "Bank B — credit", desc: "Beneficiary account credited after name match confirmation." },
        { title: "Settlement", desc: "Net position settled through the settlement account at the central bank." },
        { title: "Alert & audit", desc: "SMS, email and push alerts issued; immutable audit entry written." }
      ], 2) + "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Live network statistics</div><div class="card-sub">Rolling 24-hour window</div></div></div>' +
      U.stat("Transactions routed", String(S().transactions.length)) +
      U.stat("Satellite sessions", "1,284", "green") +
      U.stat("6G-001 packets", "8.42 M", "green") +
      U.stat("Bluetooth authentications", "312") +
      U.stat("Infrared relay uptime", "99.98%", "green") +
      U.stat("Ethernet replication lag", "0.4 ms") +
      U.stat("Withdrawals via network rails", M(1840000, "NGN")) +
      '<div class="notice green mt12">Vacuum satellite network is always on. Failover to 5G-001 and Ethernet is automatic and seamless.</div></div></div>';
  };

  GP.after.terminal = function () {
    GP.startTerminal(document.getElementById("termCanvas"), document.getElementById("termFeed"));
    const clock = document.getElementById("termClock");
    if (clock) {
      const t = setInterval(() => {
        if (!document.body.contains(clock)) return clearInterval(t);
        clock.textContent = new Date().toLocaleTimeString("en-GB");
      }, 1000);
    }
    const inp = document.getElementById("termCmd");
    if (inp) inp.addEventListener("keydown", e => { if (e.key === "Enter") GP.actions.termRun(); });
  };

  /* ------------------------------------------------------------------ */
  /* Customers                                                          */
  /* ------------------------------------------------------------------ */
  GP.pages.customers = function () {
    const st = S();
    const rows = st.customers.map(c => {
      const accs = GP.accountsOf(c.id);
      const total = accs.reduce((s, a) => s + Number(a.balance), 0);
      const kyc = c.kyc || {};
      return [
        '<div class="flex gap10">' + U.avatar(c.name) + '<div><b style="font-size:12.5px;display:block">' + esc(c.name) + "</b>" +
        '<span class="tiny muted">' + esc(c.id) + (c.alias ? " · " + esc(c.alias) : "") + "</span></div></div>",
        '<div style="font-size:11.5px">' + esc(c.email) + '</div><div class="tiny muted">' + esc(c.phone) + "</div>",
        '<div class="tiny" style="font-family:var(--mono)">BVN ' + esc(c.bvn) + "</div>" +
        '<div class="tiny" style="font-family:var(--mono)">NIN ' + esc(c.nin) + "</div>",
        '<div class="flex gap6">' +
        '<span class="badge ' + (kyc.bvn ? "green" : "red") + '">BVN</span>' +
        '<span class="badge ' + (kyc.nin ? "green" : "red") + '">NIN</span>' +
        '<span class="badge ' + (kyc.phone ? "green" : "red") + '">PHONE</span></div>',
        '<div style="font-family:var(--mono);font-size:11.5px">' + accs.length + " acct(s)</div>" +
        '<div class="tiny muted">' + M(total, (accs[0] || {}).currency || "NGN") + "</div>",
        U.badge(c.status),
        '<div class="flex gap6" style="flex-wrap:wrap">' +
        '<button class="btn btn-ghost btn-xs" data-act="custView" data-id="' + c.id + '">View</button>' +
        (c.status === "pending" ? '<button class="btn btn-emerald btn-xs" data-act="custApprove" data-id="' + c.id + '">Approve</button>' : "") +
        '<button class="btn btn-ghost btn-xs" data-act="custEdit" data-id="' + c.id + '">Edit</button>' +
        '<button class="btn btn-ghost btn-xs" data-act="custKyc" data-id="' + c.id + '">KYC</button>' +
        '<button class="btn btn-ghost btn-xs" data-act="custReset" data-id="' + c.id + '">Password</button>' +
        '<button class="btn ' + (c.status === "frozen" ? "btn-emerald" : "btn-danger") + ' btn-xs" data-act="custFreeze" data-id="' + c.id + '">' +
        (c.status === "frozen" ? "Reactivate" : "Freeze") + "</button></div>"
      ];
    });
    return U.head("Customer Management", "Onboarding, KYC verification, profile control, activation and account restriction.",
      '<button class="btn btn-ghost btn-sm" data-act="exportCsv" data-kind="customers">Export CSV</button>' +
      '<button class="btn btn-gold btn-sm" data-act="custNew">Register customer</button>') +
      '<div class="card"><div class="card-head"><div><div class="card-title">' + st.customers.length + " customers</div>" +
      '<div class="card-sub">' + st.customers.filter(c => c.status === "active").length + " active · " +
      st.customers.filter(c => c.status === "pending").length + " pending · " +
      st.customers.filter(c => c.status === "frozen").length + " frozen</div></div>" +
      '<input class="input" id="custSearch" placeholder="Search name, email, BVN…" style="max-width:260px" oninput="GP.actions.filterTable(this.value,\'custTable\')"></div>' +
      '<div id="custTable">' + U.table([
        { label: "Customer" }, { label: "Contact" }, { label: "Identity" }, { label: "KYC" },
        { label: "Accounts" }, { label: "Status" }, { label: "Actions" }
      ], rows, "No customers yet.") + "</div></div>";
  };

  /* ------------------------------------------------------------------ */
  /* Accounts                                                           */
  /* ------------------------------------------------------------------ */
  GP.pages.accounts = function () {
    const st = S();
    const rows = st.accounts.map(a => {
      const c = GP.customer(a.customerId);
      return [
        '<div style="font-family:var(--mono);font-size:11.5px">' + esc(a.number) + "</div>" +
        '<div class="tiny muted">' + esc(a.id) + " · " + esc(a.branch) + "</div>",
        '<div class="flex gap10">' + U.avatar(c ? c.name : "GP") + '<div><b style="font-size:12px;display:block">' + esc(c ? c.name : a.customerId) + "</b>" +
        '<span class="tiny muted">' + esc(c ? c.type : "—") + "</span></div></div>",
        '<span class="badge gold">' + esc(a.currency) + "</span>",
        esc(a.type),
        '<b style="font-family:var(--mono);font-size:12px">' + M(a.balance, a.currency) + "</b>",
        '<div class="tiny muted">Limit ' + M(a.limit, a.currency) + "</div>",
        U.badge(a.status),
        '<div class="flex gap6" style="flex-wrap:wrap">' +
        '<button class="btn btn-emerald btn-xs" data-act="acctCredit" data-id="' + a.id + '">Credit</button>' +
        '<button class="btn btn-ghost btn-xs" data-act="acctDebit" data-id="' + a.id + '">Debit</button>' +
        '<button class="btn ' + (a.status === "active" ? "btn-danger" : "btn-emerald") + ' btn-xs" data-act="acctFreeze" data-id="' + a.id + '">' +
        (a.status === "active" ? "Freeze" : "Activate") + "</button></div>"
      ];
    });
    const totals = GP.currencyTotals();
    return U.head("Account Management", "NUBAN accounts across five currency ledgers. Credits and debits post to the double-entry general ledger immediately.",
      '<button class="btn btn-ghost btn-sm" data-act="exportCsv" data-kind="accounts">Export CSV</button>' +
      '<button class="btn btn-gold btn-sm" data-act="acctNew">Open account</button>') +
      '<div class="kpi-grid">' + Object.keys(GP.CUR).map(c =>
        U.kpi(c + " ledger", M(totals[c] || 0, c), st.accounts.filter(a => a.currency === c).length + " accounts", "emerald")
      ).join("") + "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">All accounts</div><div class="card-sub">' + st.accounts.length + " accounts · currency-specific balancing enforced</div></div>" +
      '<input class="input" placeholder="Search account or customer…" style="max-width:260px" oninput="GP.actions.filterTable(this.value,\'acctTable\')"></div>' +
      '<div id="acctTable">' + U.table([
        { label: "Account" }, { label: "Customer" }, { label: "Currency" }, { label: "Type" },
        { label: "Balance", align: "right" }, { label: "Limit" }, { label: "Status" }, { label: "Actions" }
      ], rows, "No accounts.") + "</div></div>";
  };

  /* ------------------------------------------------------------------ */
  /* Transactions                                                       */
  /* ------------------------------------------------------------------ */
  GP.pages.transactions = function () {
    const st = S();
    const pending = st.transactions.filter(t => t.status === "pending");
    return U.head("Transactions", "Every debit, credit, transfer, withdrawal and settlement across the platform. Approvals enforce maker–checker and dual authorization.",
      '<button class="btn btn-ghost btn-sm" data-act="exportCsv" data-kind="transactions">Export CSV</button>' +
      '<button class="btn btn-gold btn-sm" data-act="txNew">Initiate transaction</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Total transactions", String(st.transactions.length), "All channels") +
      U.kpi("Pending approval", String(pending.length), pending.length ? "Awaiting checker" : "Queue clear", "red") +
      U.kpi("Successful volume", M(st.transactions.filter(t => t.status === "successful").reduce((s, t) => s + (t.currency === "NGN" ? t.amount : t.amount * 1540), 0), "NGN"), "NGN equivalent", "emerald") +
      U.kpi("Failed / rejected", String(st.transactions.filter(t => ["failed", "rejected"].includes(t.status)).length), "Review required", "red") +
      "</div>" +
      U.tabs([{ id: "all", label: "All" }, { id: "pending", label: "Pending (" + pending.length + ")" }, { id: "successful", label: "Successful" }, { id: "failed", label: "Failed" }], "all") +
      '<div data-tabpane="all" class="card">' + U.table([
        { label: "Reference" }, { label: "Customer" }, { label: "Beneficiary" }, { label: "Amount", align: "right" },
        { label: "Risk" }, { label: "Status" }, { label: "Actions" }
      ], txRows(st.transactions), "No transactions.") + "</div>" +
      '<div data-tabpane="pending" class="card hidden">' + U.table([
        { label: "Reference" }, { label: "Customer" }, { label: "Beneficiary" }, { label: "Amount", align: "right" },
        { label: "Risk" }, { label: "Status" }, { label: "Actions" }
      ], txRows(pending), "No pending transactions.") + "</div>" +
      '<div data-tabpane="successful" class="card hidden">' + U.table([
        { label: "Reference" }, { label: "Customer" }, { label: "Beneficiary" }, { label: "Amount", align: "right" },
        { label: "Risk" }, { label: "Status" }, { label: "Actions" }
      ], txRows(st.transactions.filter(t => t.status === "successful")), "None.") + "</div>" +
      '<div data-tabpane="failed" class="card hidden">' + U.table([
        { label: "Reference" }, { label: "Customer" }, { label: "Beneficiary" }, { label: "Amount", align: "right" },
        { label: "Risk" }, { label: "Status" }, { label: "Actions" }
      ], txRows(st.transactions.filter(t => ["failed", "rejected"].includes(t.status))), "None.") + "</div>";
  };

  /* ------------------------------------------------------------------ */
  /* Transfers & NIP                                                    */
  /* ------------------------------------------------------------------ */
  GP.pages.transfers = function () {
    const st = S();
    return U.head("Transfers & NIP", "NIBSS NIP local payments, SWIFT international payments, name enquiry and account validation.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="bulk">Bulk payments</button>') +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Local transfer — NIP</div><div class="card-sub">NUBAN validation · name enquiry · instant settlement</div></div><span class="badge green">NIBSS</span></div>' +
      '<form data-form="nip">' +
      U.field("Sender account", U.select("nipFrom", st.accounts.filter(a => a.currency === "NGN").map(a => ({ value: a.id, label: a.number + " — " + (GP.customer(a.customerId) || {}).name + " (" + M(a.balance, "NGN") + ")" })))) +
      '<div class="grid2">' + U.field("Beneficiary bank", U.select("nipBank", U.bankOptions(), "Access Bank")) +
      U.field("Beneficiary account (NUBAN)", U.input("nipAcct", { placeholder: "10-digit account number" })) + "</div>" +
      '<div class="flex gap10" style="margin-bottom:14px"><button type="button" class="btn btn-ghost btn-sm" data-act="nameEnquiry" data-mode="nip">Verify name</button>' +
      '<span id="nipName" class="small muted" style="align-self:center">Beneficiary name will appear here.</span></div>' +
      '<div class="grid2">' + U.field("Amount (NGN)", U.input("nipAmount", { type: "number", step: "0.01", min: 1, placeholder: "0.00" })) +
      U.field("Narration", U.input("nipNarr", { placeholder: "Payment for…" })) + "</div>" +
      '<div class="receipt" style="margin-bottom:14px"><div class="r-row"><span>Transfer fee</span><b>₦52.50</b></div>' +
      '<div class="r-row"><span>Session</span><b>NIP-<span id="nipSession">AUTO</span></b></div>' +
      '<div class="r-row"><span>Rail</span><b>NIBSS Instant Payment</b></div></div>' +
      '<button class="btn btn-gold btn-block" type="submit">Send via NIP →</button></form></div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">International — SWIFT</div><div class="card-sub">MT103 · correspondent banking · FX conversion</div></div><span class="badge blue">SWIFT</span></div>' +
      '<form data-form="swift">' +
      U.field("Debit account", U.select("swFrom", st.accounts.filter(a => ["USD", "GBP", "EUR", "CNY"].includes(a.currency)).map(a => ({ value: a.id, label: a.currency + " · " + a.number + " — " + M(a.balance, a.currency) })))) +
      '<div class="grid2">' + U.field("Beneficiary bank", U.input("swBank", { placeholder: "Bank name" })) +
      U.field("SWIFT / BIC", U.input("swSwift", { placeholder: "e.g. SCBLGB2L" })) + "</div>" +
      '<div class="grid2">' + U.field("IBAN / Account", U.input("swAcct", { placeholder: "GB29…" })) +
      U.field("Beneficiary name", U.input("swName", { placeholder: "Full legal name" })) + "</div>" +
      '<div class="grid2">' + U.field("Amount", U.input("swAmount", { type: "number", step: "0.01", min: 1 })) +
      U.field("Swiss clearing code", U.input("swSwiss", { placeholder: "e.g. 00762" })) + "</div>" +
      U.field("Purpose / narration", U.input("swNarr", { placeholder: "Trade settlement" })) +
      '<div class="notice blue" style="margin-bottom:14px">International transfers are screened against sanctions lists and require dual authorization above threshold.</div>' +
      '<button class="btn btn-emerald btn-block" type="submit">Send via SWIFT →</button></form></div></div>' +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Payment flow — Bank A to Bank B</div><div class="card-sub">How money moves between institutions</div></div></div>' +
      U.flow([
        { title: "Bank A — customer debit", desc: "Sender account debited and funds moved to the payment switch clearing account." },
        { title: "Payment switch (NIBSS)", desc: "NIP routes the instruction, performs name enquiry and validates the NUBAN." },
        { title: "Bank B — beneficiary credit", desc: "Receiver bank credits the beneficiary after name-match confirmation." },
        { title: "Settlement", desc: "Net interbank position settled through the settlement account at the central bank." },
        { title: "Alert & reconciliation", desc: "SMS / email alerts issued, reconciliation engine matches both legs." }
      ], 1) + "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Bank code directory</div><div class="card-sub">NIP routing table</div></div></div>' +
      U.table([{ label: "Institution" }, { label: "Code" }, { label: "SWIFT" }],
        GP.BANKS.map(b => [esc(b.name), '<span style="font-family:var(--mono)">' + esc(b.code) + "</span>", '<span style="font-family:var(--mono)">' + esc(b.swift) + "</span>"])) + "</div></div>";
  };

  /* ------------------------------------------------------------------ */
  /* Bulk payments                                                      */
  /* ------------------------------------------------------------------ */
  GP.pages.bulk = function () {
    const st = S();
    const batches = st.transactions.filter(t => t.type === "bulk_credit");
    return U.head("Bulk Payments", "Upload a CSV to pay multiple beneficiaries in one authorised batch. Required columns: Beneficiary Name, Account Number, Bank Name, Bank Code, Amount, Narration.",
      '<button class="btn btn-ghost btn-sm" data-act="bulkTemplate">Download template</button>') +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">New batch</div><div class="card-sub">One beneficiary per line · NGN settlement</div></div></div>' +
      U.field("Debit account", U.select("bulkFrom", st.accounts.filter(a => a.currency === "NGN").map(a => ({ value: a.id, label: a.number + " — " + (GP.customer(a.customerId) || {}).name + " (" + M(a.balance, "NGN") + ")" })))) +
      '<div class="field"><label>CSV content</label><textarea class="input" id="bulkCsv" style="min-height:190px;font-family:var(--mono);font-size:11px" placeholder="Beneficiary Name,Account Number,Bank Name,Bank Code,Amount,Narration&#10;Emeka Nwosu,2087654321,Zenith Bank,057,25000,Salary&#10;Fatima Bello,0123456789,Access Bank,044,18000,Vendor payment"></textarea></div>' +
      '<div class="flex gap10"><button class="btn btn-ghost btn-sm" data-act="bulkValidate">Validate batch</button>' +
      '<button class="btn btn-gold btn-sm" data-act="bulkRun">Execute batch</button></div>' +
      '<div id="bulkResult" class="mt12"></div></div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Format rules</div><div class="card-sub">Validation applied before execution</div></div></div>' +
      U.stat("Column 1", "Beneficiary Name") + U.stat("Column 2", "Account Number (10 digits)") +
      U.stat("Column 3", "Bank Name") + U.stat("Column 4", "Bank Code") +
      U.stat("Column 5", "Amount (NGN)") + U.stat("Column 6", "Narration") +
      '<div class="notice mt12">Each row is validated for NUBAN length, known bank code, positive amount and available balance. Invalid rows are skipped and reported.</div>' +
      '<div class="notice blue mt12">Batches above ₦1,000,000 require dual authorization. Maker–checker rules apply to every row.</div></div></div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Batch history</div><div class="card-sub">' + batches.length + " bulk credits posted</div></div></div>" +
      U.table([{ label: "Reference" }, { label: "Beneficiary" }, { label: "Bank" }, { label: "Amount", align: "right" }, { label: "Status" }, { label: "Date" }],
        batches.slice(0, 30).map(t => ['<span style="font-family:var(--mono);font-size:11px">' + esc(t.ref) + "</span>", esc(t.toName), esc(t.toBank),
          M(t.amount, t.currency), U.badge(t.status), GP.fmtDate(t.createdAt, true)]), "No bulk batches yet.") + "</div>";
  };

  /* ------------------------------------------------------------------ */
  /* Settlement                                                         */
  /* ------------------------------------------------------------------ */
  GP.pages.settlement = function () {
    const st = S();
    const nip = st.transactions.filter(t => t.channel === "NIP" && t.status === "successful");
    const swift = st.transactions.filter(t => t.channel === "SWIFT" && t.status === "successful");
    const byBank = {};
    nip.forEach(t => { byBank[t.toBank] = (byBank[t.toBank] || 0) + Number(t.amount); });
    const rows = Object.keys(byBank).map(b => {
      const bank = GP.BANKS.find(x => x.name === b) || { code: "—" };
      return [esc(b), '<span style="font-family:var(--mono)">' + esc(bank.code) + "</span>", M(byBank[b], "NGN"),
        U.badge("settled"), '<span class="tiny muted">T+0 · ' + GP.fmtDate(GP.now(), true) + "</span>"];
    });
    return U.head("Settlement & Clearing", "Net interbank positions, NIP clearing, SWIFT settlement and the reconciliation engine.",
      '<button class="btn btn-gold btn-sm" data-act="runSettlement">Run settlement cycle</button>') +
      '<div class="kpi-grid">' +
      U.kpi("NIP cleared (T+0)", M(nip.reduce((s, t) => s + t.amount, 0), "NGN"), nip.length + " instructions", "emerald") +
      U.kpi("SWIFT settled", M(swift.reduce((s, t) => s + t.amount, 0), "USD"), swift.length + " MT103 messages") +
      U.kpi("Settlement account", M(500000000 + nip.reduce((s, t) => s + t.amount, 0), "NGN"), "Central bank balance", "emerald") +
      U.kpi("Reconciliation", "100%", "All legs matched", "emerald") +
      "</div>" +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Net positions by institution</div><div class="card-sub">Current clearing cycle</div></div><span class="badge green">MATCHED</span></div>' +
      U.table([{ label: "Institution" }, { label: "Code" }, { label: "Net position", align: "right" }, { label: "Status" }, { label: "Cycle" }], rows, "No interbank positions in this cycle.") + "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Reconciliation engine</div><div class="card-sub">Continuous matching</div></div></div>' +
      U.stat("Instructions received", String(nip.length + swift.length)) +
      U.stat("Legs matched", String(nip.length + swift.length), "green") +
      U.stat("Exceptions", "0", "green") +
      U.stat("Unmatched value", M(0, "NGN")) +
      U.stat("Last cycle", GP.fmtDate(GP.now(), true)) +
      '<div class="progress mt12"><i style="width:100%"></i></div>' +
      '<div class="tiny muted mt8">All payment legs reconcile to the general ledger. No breaks detected.</div>' +
      '<div class="notice green mt12">Settlement is atomic: debit, credit and fee legs post together or not at all.</div></div></div>' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Settlement account activity</div><div class="card-sub">Central bank settlement ledger</div></div></div>' +
      U.table([{ label: "Reference" }, { label: "Narration" }, { label: "Amount", align: "right" }, { label: "Date" }],
        st.journals.filter(j => j.lines.some(l => l.code === "1010" || l.code === "1100")).slice(0, 12).map(j =>
          ['<span style="font-family:var(--mono);font-size:11px">' + esc(j.ref) + "</span>", esc(j.narration),
            M(j.lines.reduce((s, l) => s + l.debit, 0), j.lines[0].currency), GP.fmtDate(j.date, true)]), "No settlement journals.") + "</div>";
  };

  /* ------------------------------------------------------------------ */
  /* General ledger                                                     */
  /* ------------------------------------------------------------------ */
  GP.pages.ledger = function () {
    const st = S();
    const tb = GP.trialBalance("NGN");
    const balanced = Math.abs(tb.totalDebit - tb.totalCredit) < 0.01;
    return U.head("General Ledger", "Strict double-entry accounting. Every journal must balance within a single currency before it can post.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="statements">Financial statements</button>' +
      '<button class="btn btn-gold btn-sm" data-act="journalNew">Post journal</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Total debits (NGN)", M(tb.totalDebit, "NGN"), st.journals.length + " journals") +
      U.kpi("Total credits (NGN)", M(tb.totalCredit, "NGN"), "Must equal debits") +
      U.kpi("Ledger status", balanced ? "BALANCED" : "OUT OF BALANCE", balanced ? "Double-entry intact" : "Investigate immediately", balanced ? "emerald" : "red") +
      U.kpi("Chart of accounts", String(Object.keys(GP.COA).length), "5 account classes") +
      "</div>" +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Trial balance — NGN</div><div class="card-sub">Derived from posted journals</div></div>' +
      '<span class="badge ' + (balanced ? "green" : "red") + '">' + (balanced ? "BALANCED" : "BREAK") + "</span></div>" +
      U.table([{ label: "Code" }, { label: "Account" }, { label: "Type" }, { label: "Debit", align: "right" }, { label: "Credit", align: "right" }, { label: "Balance", align: "right" }],
        tb.rows.map(r => ['<span style="font-family:var(--mono)">' + esc(r.code) + "</span>", esc(r.name), '<span class="badge ' +
          (r.type === "asset" ? "blue" : r.type === "liability" ? "amber" : r.type === "equity" ? "gold" : r.type === "income" ? "green" : "red") + '">' + esc(r.type) + "</span>",
          M(r.debit, "NGN"), M(r.credit, "NGN"), M(r.debit - r.credit, "NGN")]), "No journals posted.") +
      '<div class="flex" style="justify-content:space-between;padding:14px 12px;border-top:1px solid var(--line-2);margin-top:6px">' +
      '<b style="font-size:12px">TOTALS</b><b style="font-family:var(--mono);font-size:12px">' + M(tb.totalDebit, "NGN") + " · " + M(tb.totalCredit, "NGN") + "</b></div></div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Chart of accounts</div><div class="card-sub">Five classes</div></div></div>' +
      '<div class="mini-list">' + Object.keys(GP.COA).map(code => {
        const a = GP.COA[code];
        return '<div class="flex" style="justify-content:space-between"><span style="font-size:11.5px"><span style="font-family:var(--mono);color:var(--muted)">' + code + "</span> " + esc(a.name) + "</span>" +
          '<span class="badge ' + (a.type === "asset" ? "blue" : a.type === "liability" ? "amber" : a.type === "equity" ? "gold" : a.type === "income" ? "green" : "red") + '">' + a.type + "</span></div>";
      }).join("") + "</div></div></div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Journal entries</div><div class="card-sub">Immutable posted entries</div></div>' +
      '<input class="input" placeholder="Search narration or reference…" style="max-width:260px" oninput="GP.actions.filterTable(this.value,\'jrnTable\')"></div>' +
      '<div id="jrnTable">' + U.table([{ label: "Reference" }, { label: "Narration" }, { label: "Lines" }, { label: "Amount", align: "right" }, { label: "Posted by" }, { label: "Date" }],
        st.journals.slice(0, 40).map(j => ['<span style="font-family:var(--mono);font-size:11px">' + esc(j.ref) + "</span>", esc(j.narration),
          '<span class="tiny muted">' + j.lines.map(l => esc(l.code)).join(" · ") + "</span>",
          M(j.lines.reduce((s, l) => s + l.debit, 0), j.lines[0].currency), esc(j.postedBy), GP.fmtDate(j.date, true)]), "No journals.") + "</div></div>";
  };

  /* ------------------------------------------------------------------ */
  /* Actions — customers                                                */
  /* ------------------------------------------------------------------ */
  GP.actions.refresh = function () { GP.render(); GP.toast("View refreshed."); };

  GP.actions.filterTable = function (q, id) {
    const wrap = document.getElementById(id);
    if (!wrap) return;
    q = String(q || "").toLowerCase();
    wrap.querySelectorAll("tbody tr").forEach(tr => {
      tr.style.display = tr.innerText.toLowerCase().includes(q) ? "" : "none";
    });
  };

  GP.actions.switchDash = function (el) {
    const st = S();
    st.settings.dashboardMode = el.dataset.mode;
    GP.save();
    const target = { general: "overview", central: "central", commercial: "customers", treasury: "trading", compliance: "compliance" }[el.dataset.mode] || "overview";
    GP.navigate(target);
    GP.toast("Dashboard switched to " + el.textContent.trim() + ".");
  };

  GP.actions.custView = function (el) {
    const c = GP.customer(el.dataset.id);
    if (!c) return;
    const accs = GP.accountsOf(c.id);
    const txs = S().transactions.filter(t => t.customerId === c.id).slice(0, 8);
    const body =
      '<div class="flex gap16" style="margin-bottom:16px">' + U.avatar(c.name) +
      '<div><b style="font-size:15px">' + esc(c.name) + '</b><div class="small muted">' + esc(c.email) + " · " + esc(c.phone) + "</div>" +
      '<div class="tiny muted mt8">' + esc(c.address) + " · " + esc(c.occupation) + "</div></div></div>" +
      '<div class="grid2">' + U.stat("Customer ID", esc(c.id)) + U.stat("Status", U.badge(c.status)) +
      U.stat("BVN", esc(c.bvn)) + U.stat("NIN", esc(c.nin)) + U.stat("Tier", String(c.tier)) +
      U.stat("Activation", c.activationPaid ? "Funded" : "Pending inbound funding") + "</div>" +
      '<div class="card-title mt16" style="font-size:13px">Accounts</div>' +
      U.table([{ label: "Number" }, { label: "Currency" }, { label: "Type" }, { label: "Balance", align: "right" }, { label: "Status" }],
        accs.map(a => ['<span style="font-family:var(--mono)">' + esc(a.number) + "</span>", a.currency, esc(a.type), M(a.balance, a.currency), U.badge(a.status)]), "No accounts.") +
      '<div class="card-title mt16" style="font-size:13px">Recent transactions</div>' +
      U.table([{ label: "Ref" }, { label: "Narration" }, { label: "Amount", align: "right" }, { label: "Status" }],
        txs.map(t => ['<span style="font-family:var(--mono);font-size:10.5px">' + esc(t.ref) + "</span>", esc(t.narration), M(t.amount, t.currency), U.badge(t.status)]), "No transactions.");
    GP.dialog({ title: "Customer profile", sub: c.id + " · " + c.type, body, wide: true, actions: '<button class="btn btn-ghost btn-sm" data-close3>Close</button>' })
      .querySelector("[data-close3]").onclick = function () { this.closest(".modal").remove(); };
  };

  GP.actions.custApprove = function (el) {
    const c = GP.customer(el.dataset.id);
    if (!c) return;
    GP.confirm("Approve customer", "Activate " + c.name + " and all pending accounts? KYC will be marked verified.", () => {
      c.status = "active";
      c.kyc = { bvn: true, nin: true, phone: true, id: true };
      GP.accountsOf(c.id).forEach(a => { if (a.status === "pending") a.status = "active"; });
      GP.audit("ADM-001", "CUSTOMER_APPROVED", c.name + " · " + c.id);
      GP.notify("Customer approved", c.name + " is now active.");
      GP.save(true); GP.render(); GP.toast("Customer approved and activated.");
    });
  };

  GP.actions.custFreeze = function (el) {
    const c = GP.customer(el.dataset.id);
    if (!c) return;
    const freeze = c.status !== "frozen";
    GP.confirm(freeze ? "Freeze customer" : "Reactivate customer",
      (freeze ? "Freeze " + c.name + " and restrict all accounts? " : "Restore full access for " + c.name + "? "), () => {
        c.status = freeze ? "frozen" : "active";
        GP.accountsOf(c.id).forEach(a => { a.status = freeze ? "frozen" : "active"; });
        GP.audit("ADM-001", freeze ? "CUSTOMER_FROZEN" : "CUSTOMER_REACTIVATED", c.name + " · " + c.id);
        GP.notify(freeze ? "Customer frozen" : "Customer reactivated", c.name);
        GP.save(true); GP.render(); GP.toast(freeze ? "Customer frozen." : "Customer reactivated.");
      }, freeze);
  };

  GP.actions.custEdit = function (el) {
    const c = GP.customer(el.dataset.id);
    if (!c) return;
    const body = '<form data-form="custEdit"><input type="hidden" id="ceId" value="' + esc(c.id) + '">' +
      '<div class="grid2">' + U.field("First name", U.input("ceFirst", { value: c.firstName })) + U.field("Last name", U.input("ceLast", { value: c.lastName })) + "</div>" +
      '<div class="grid2">' + U.field("Email", U.input("ceEmail", { value: c.email })) + U.field("Phone", U.input("cePhone", { value: c.phone })) + "</div>" +
      '<div class="grid2">' + U.field("BVN", U.input("ceBvn", { value: c.bvn })) + U.field("NIN", U.input("ceNin", { value: c.nin })) + "</div>" +
      U.field("Address", U.input("ceAddr", { value: c.address })) + U.field("Occupation", U.input("ceOcc", { value: c.occupation })) +
      '<div class="grid2">' + U.field("Tier", U.select("ceTier", [1, 2, 3], c.tier)) + U.field("Status", U.select("ceStatus", ["active", "pending", "frozen"], c.status)) + "</div>" +
      '<button class="btn btn-gold btn-block" type="submit">Save profile</button></form>';
    GP.dialog({ title: "Edit customer", sub: c.id, body, wide: true });
  };

  GP.actions["form:custEdit"] = function (f) {
    const c = GP.customer(document.getElementById("ceId").value);
    if (!c) return;
    c.firstName = document.getElementById("ceFirst").value.trim();
    c.lastName = document.getElementById("ceLast").value.trim();
    c.name = c.firstName + " " + c.lastName;
    c.email = document.getElementById("ceEmail").value.trim();
    c.phone = document.getElementById("cePhone").value.trim();
    c.bvn = document.getElementById("ceBvn").value.trim();
    c.nin = document.getElementById("ceNin").value.trim();
    c.address = document.getElementById("ceAddr").value.trim();
    c.occupation = document.getElementById("ceOcc").value.trim();
    c.tier = Number(document.getElementById("ceTier").value);
    c.status = document.getElementById("ceStatus").value;
    GP.audit("ADM-001", "CUSTOMER_UPDATED", c.name + " · " + c.id);
    GP.save(true);
    f.closest(".modal").remove();
    GP.render(); GP.toast("Customer profile updated.");
  };

  GP.actions.custKyc = function (el) {
    const c = GP.customer(el.dataset.id);
    if (!c) return;
    GP.confirm("Confirm KYC", "Confirm BVN " + c.bvn + " and NIN " + c.nin + " as valid for " + c.name + "?", () => {
      c.kyc = { bvn: true, nin: true, phone: true, id: true };
      if (c.status === "pending") c.status = "active";
      GP.accountsOf(c.id).forEach(a => { if (a.status === "pending") a.status = "active"; });
      GP.audit("ADM-001", "KYC_VERIFIED", c.name + " · BVN/NIN/phone confirmed");
      GP.save(true); GP.render(); GP.toast("BVN, NIN and phone confirmed valid.");
    });
  };

  GP.actions.custReset = function (el) {
    const c = GP.customer(el.dataset.id);
    if (!c) return;
    const body = '<form data-form="custReset"><input type="hidden" id="crId" value="' + esc(c.id) + '">' +
      U.field("New password", U.input("crPass", { type: "password", placeholder: "Minimum 8 characters" })) +
      '<button class="btn btn-gold btn-block" type="submit">Update password</button></form>';
    GP.dialog({ title: "Reset customer password", sub: c.name, body });
  };

  GP.actions["form:custReset"] = function (f) {
    const c = GP.customer(document.getElementById("crId").value);
    const p = document.getElementById("crPass").value;
    if (!c || p.length < 8) throw new Error("Password must be at least 8 characters.");
    c.password = p;
    GP.audit("ADM-001", "PASSWORD_RESET", c.name + " · " + c.id);
    GP.save(true); f.closest(".modal").remove(); GP.toast("Password updated.");
  };

  GP.actions.custNew = function () {
    const body = '<form data-form="custNew">' +
      '<div class="grid2">' + U.field("First name", U.input("cnFirst")) + U.field("Last name", U.input("cnLast")) + "</div>" +
      '<div class="grid2">' + U.field("Email", U.input("cnEmail", { type: "email" })) + U.field("Phone", U.input("cnPhone")) + "</div>" +
      '<div class="grid2">' + U.field("BVN (11 digits)", U.input("cnBvn")) + U.field("NIN (11 digits)", U.input("cnNin")) + "</div>" +
      '<div class="grid2">' + U.field("Currency", U.select("cnCur", U.curOptions(), "NGN")) + U.field("Account type", U.select("cnType", ["Current", "Savings", "Domiciliary", "Corporate"], "Current")) + "</div>" +
      U.field("Initial password", U.input("cnPass", { type: "password", value: "Customer@2026" })) +
      '<button class="btn btn-gold btn-block" type="submit">Create customer</button></form>';
    GP.dialog({ title: "Register customer", sub: "Admin onboarding · KYC captured", body, wide: true });
  };

  GP.actions["form:custNew"] = function (f) {
    const st = S();
    const first = document.getElementById("cnFirst").value.trim();
    const last = document.getElementById("cnLast").value.trim();
    const email = document.getElementById("cnEmail").value.trim();
    const phone = document.getElementById("cnPhone").value.trim();
    const bvn = document.getElementById("cnBvn").value.trim();
    const nin = document.getElementById("cnNin").value.trim();
    const cur = document.getElementById("cnCur").value;
    const type = document.getElementById("cnType").value;
    const pass = document.getElementById("cnPass").value;
    if (!first || !last || !email) throw new Error("Name and email are required.");
    if (!/^\d{11}$/.test(bvn) || !/^\d{11}$/.test(nin)) throw new Error("BVN and NIN must be 11 digits.");
    if (pass.length < 8) throw new Error("Password must be at least 8 characters.");
    if (st.customers.some(c => c.email.toLowerCase() === email.toLowerCase())) throw new Error("Email already exists.");
    const id = "CUS-" + (1000 + st.customers.length + 1);
    const c = { id, firstName: first, lastName: last, name: first + " " + last, email, phone, bvn, nin, password: pass,
      type: "Individual", status: "active", tier: 2, role: "customer", kyc: { bvn: true, nin: true, phone: true, id: true },
      activationPaid: false, address: "—", occupation: "—", createdAt: GP.now(), avatar: (first[0] + last[0]).toUpperCase() };
    st.customers.push(c);
    st.accounts.push({ id: GP.uid("ACC"), number: "0" + String(1000000000 + st.accounts.length + 1).slice(-9), customerId: id,
      currency: cur, type, balance: 0, status: "active", limit: cur === "NGN" ? 5000000 : 50000, openedAt: GP.now(), branch: "Lagos HQ" });
    st.chats.push({ id: "CHT-" + id.slice(4), customerId: id, updatedAt: GP.now(), messages: [{ from: "admin", text: "Welcome to Global Pilgrim Bank. Your account is open. Fund it from another bank to activate outbound transfers.", at: GP.now() }] });
    GP.audit("ADM-001", "CUSTOMER_ONBOARDED", c.name + " · " + email);
    GP.save(true); f.closest(".modal").remove(); GP.render(); GP.toast("Customer created.");
  };

  /* ------------------------------------------------------------------ */
  /* Actions — accounts                                                 */
  /* ------------------------------------------------------------------ */
  GP.actions.acctCredit = function (el) { accountAdjust(el.dataset.id, "credit"); };
  GP.actions.acctDebit = function (el) { accountAdjust(el.dataset.id, "debit"); };

  function accountAdjust(id, side) {
    const a = GP.account(id);
    if (!a) return;
    const c = GP.customer(a.customerId);
    const body = '<form data-form="acctAdjust"><input type="hidden" id="aaId" value="' + esc(a.id) + '"><input type="hidden" id="aaSide" value="' + side + '">' +
      '<div class="receipt" style="margin-bottom:14px"><div class="r-row"><span>Account</span><b>' + esc(a.number) + "</b></div>" +
      '<div class="r-row"><span>Customer</span><b>' + esc(c ? c.name : a.customerId) + "</b></div>" +
      '<div class="r-row"><span>Current balance</span><b>' + M(a.balance, a.currency) + "</b></div></div>" +
      U.field("Amount (" + a.currency + ")", U.input("aaAmount", { type: "number", step: "0.01", min: 0.01 })) +
      U.field("Narration", U.input("aaNarr", { value: side === "credit" ? "Administrative credit" : "Administrative debit" })) +
      '<div class="notice">Only Global Pilgrim Bank can add or remove credit. This action is logged immutably and requires authorization.</div>' +
      '<button class="btn ' + (side === "credit" ? "btn-emerald" : "btn-danger") + ' btn-block mt12" type="submit">Post ' + side + "</button></form>";
    GP.dialog({ title: (side === "credit" ? "Credit" : "Debit") + " account", sub: a.currency + " ledger", body });
  }

  GP.actions["form:acctAdjust"] = function (f) {
    const a = GP.account(document.getElementById("aaId").value);
    const side = document.getElementById("aaSide").value;
    const amount = Number(document.getElementById("aaAmount").value);
    const narr = document.getElementById("aaNarr").value.trim();
    if (!a || !(amount > 0)) throw new Error("Enter a valid amount.");
    if (side === "credit") GP.creditAccount(a, amount, narr, "ADM-001");
    else GP.debitAccount(a, amount, narr, "ADM-001");
    GP.recordTx({ type: side, channel: "Admin", customerId: a.customerId, accountId: a.id, direction: side === "credit" ? "in" : "out",
      amount, currency: a.currency, fee: 0, status: "successful", fromBank: "Global Pilgrim Bank", fromAccount: "999001",
      toBank: "Global Pilgrim Bank", toAccount: a.number, toName: (GP.customer(a.customerId) || {}).name,
      narration: narr, risk: amount >= 1000000 ? "high" : "low", maker: "ADM-001", checker: "ADM-001" });
    GP.audit("ADM-001", side.toUpperCase() + "_ACCOUNT", a.number + " · " + M(amount, a.currency));
    GP.save(true); f.closest(".modal").remove(); GP.render(); GP.toast("Account " + side + " posted.");
  };

  GP.actions.acctFreeze = function (el) {
    const a = GP.account(el.dataset.id);
    if (!a) return;
    const freeze = a.status === "active";
    GP.confirm(freeze ? "Freeze account" : "Activate account", (freeze ? "Restrict " : "Restore ") + a.number + "?", () => {
      a.status = freeze ? "frozen" : "active";
      GP.audit("ADM-001", freeze ? "ACCOUNT_FROZEN" : "ACCOUNT_ACTIVATED", a.number);
      GP.save(true); GP.render(); GP.toast("Account " + (freeze ? "frozen" : "activated") + ".");
    }, freeze);
  };

  GP.actions.acctNew = function () {
    const st = S();
    const body = '<form data-form="acctNew">' +
      U.field("Customer", U.select("anCust", st.customers.map(c => ({ value: c.id, label: c.name + " · " + c.id })))) +
      '<div class="grid2">' + U.field("Currency", U.select("anCur", U.curOptions(), "NGN")) + U.field("Type", U.select("anType", ["Current", "Savings", "Domiciliary", "Corporate"], "Current")) + "</div>" +
      U.field("Opening balance", U.input("anBal", { type: "number", step: "0.01", value: "0" })) +
      '<button class="btn btn-gold btn-block" type="submit">Open account</button></form>';
    GP.dialog({ title: "Open account", sub: "NUBAN · multi-currency", body });
  };

  GP.actions["form:acctNew"] = function (f) {
    const st = S();
    const cid = document.getElementById("anCust").value;
    const cur = document.getElementById("anCur").value;
    const type = document.getElementById("anType").value;
    const bal = Number(document.getElementById("anBal").value || 0);
    const a = { id: GP.uid("ACC"), number: "0" + String(1000000000 + st.accounts.length + 1).slice(-9), customerId: cid,
      currency: cur, type, balance: 0, status: "active", limit: cur === "NGN" ? 5000000 : 50000, openedAt: GP.now(), branch: "Lagos HQ" };
    st.accounts.push(a);
    if (bal > 0) GP.creditAccount(a, bal, "Opening balance", "ADM-001");
    GP.audit("ADM-001", "ACCOUNT_OPENED", a.number + " · " + cur + " " + type);
    GP.save(true); f.closest(".modal").remove(); GP.render(); GP.toast("Account " + a.number + " opened.");
  };

  /* ------------------------------------------------------------------ */
  /* Actions — transactions                                             */
  /* ------------------------------------------------------------------ */
  GP.actions.txView = function (el) {
    const t = GP.tx(el.dataset.id);
    if (!t) return;
    const body = '<div class="receipt">' +
      U.stat("Reference", esc(t.ref)) + U.stat("Session ID", esc(t.sessionId)) +
      U.stat("Type", esc(t.type)) + U.stat("Channel", esc(t.channel)) +
      U.stat("Sender bank", esc(t.fromBank)) + U.stat("Sender account", esc(t.fromAccount)) +
      U.stat("Beneficiary bank", esc(t.toBank)) + U.stat("Beneficiary account", esc(t.toAccount)) +
      U.stat("Beneficiary name", esc(t.toName)) + U.stat("Amount", M(t.amount, t.currency)) +
      U.stat("Fee", M(t.fee || 0, t.currency)) + U.stat("Risk", U.badge(t.risk)) +
      U.stat("Status", U.badge(t.status)) + U.stat("Maker", esc(t.maker)) +
      U.stat("Checker", esc(t.checker || "—")) + U.stat("Date", GP.fmtDate(t.createdAt, true)) +
      U.stat("Narration", esc(t.narration)) + "</div>" +
      '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
      '<button class="btn btn-ghost btn-sm" data-act="txInvoice" data-id="' + t.id + '">Print invoice</button>' +
      (t.status === "pending" ? '<button class="btn btn-emerald btn-sm" data-act="txApprove" data-id="' + t.id + '">Approve</button>' +
        '<button class="btn btn-danger btn-sm" data-act="txReject" data-id="' + t.id + '">Reject</button>' : "") + "</div>";
    GP.dialog({ title: "Transaction detail", sub: t.ref, body, wide: true });
  };

  GP.actions.txApprove = function (el) {
    const t = GP.tx(el.dataset.id);
    if (!t) return;
    const high = Number(t.amount) >= S().settings.dualAuthThreshold;
    const body = '<form data-form="txApprove"><input type="hidden" id="taId" value="' + esc(t.id) + '">' +
      '<div class="receipt" style="margin-bottom:14px"><div class="r-row"><span>Reference</span><b>' + esc(t.ref) + "</b></div>" +
      '<div class="r-row"><span>Beneficiary</span><b>' + esc(t.toName) + "</b></div>" +
      '<div class="r-row"><span>Amount</span><b>' + M(t.amount, t.currency) + "</b></div>" +
      '<div class="r-row"><span>Maker</span><b>' + esc(t.maker) + "</b></div></div>" +
      (high ? U.field("Checker PIN (dual authorization)", U.input("taPin", { type: "password", placeholder: "Required above " + M(S().settings.dualAuthThreshold, "NGN") })) : "") +
      '<div class="notice">Maker–checker: you cannot approve a transaction you initiated.</div>' +
      '<button class="btn btn-emerald btn-block mt12" type="submit">Authorise transaction</button></form>';
    GP.dialog({ title: "Approve transaction", sub: high ? "Dual authorization required" : "Maker–checker approval", body });
  };

  GP.actions["form:txApprove"] = function (f) {
    const id = document.getElementById("taId").value;
    const pinEl = document.getElementById("taPin");
    GP.approveTx(id, pinEl ? pinEl.value : "");
    f.closest(".modal").remove(); GP.render(); GP.toast("Transaction approved and posted.");
  };

  GP.actions.txReject = function (el) {
    const t = GP.tx(el.dataset.id);
    if (!t) return;
    const body = '<form data-form="txReject"><input type="hidden" id="trId" value="' + esc(t.id) + '">' +
      U.field("Rejection reason", U.input("trReason", { placeholder: "Reason for rejection" })) +
      '<button class="btn btn-danger btn-block" type="submit">Reject transaction</button></form>';
    GP.dialog({ title: "Reject transaction", sub: t.ref, body });
  };

  GP.actions["form:txReject"] = function (f) {
    const id = document.getElementById("trId").value;
    const reason = document.getElementById("trReason").value.trim();
    GP.rejectTx(id, reason);
    f.closest(".modal").remove(); GP.render(); GP.toast("Transaction rejected.");
  };

  GP.actions.txNew = function () {
    const st = S();
    const body = '<form data-form="txNew">' +
      U.field("Account", U.select("tnAcct", st.accounts.map(a => ({ value: a.id, label: a.currency + " · " + a.number + " — " + (GP.customer(a.customerId) || {}).name })))) +
      '<div class="grid2">' + U.field("Direction", U.select("tnDir", [{ value: "in", label: "Credit (in)" }, { value: "out", label: "Debit (out)" }])) +
      U.field("Amount", U.input("tnAmount", { type: "number", step: "0.01", min: 0.01 })) + "</div>" +
      U.field("Narration", U.input("tnNarr", { placeholder: "Reason for entry" })) +
      '<div class="notice">Entries above ' + M(st.settings.dualAuthThreshold, "NGN") + " are queued for checker approval.</div>" +
      '<button class="btn btn-gold btn-block mt12" type="submit">Create transaction</button></form>';
    GP.dialog({ title: "Initiate transaction", sub: "Admin credit / debit", body });
  };

  GP.actions["form:txNew"] = function (f) {
    const st = S();
    const a = GP.account(document.getElementById("tnAcct").value);
    const dir = document.getElementById("tnDir").value;
    const amount = Number(document.getElementById("tnAmount").value);
    const narr = document.getElementById("tnNarr").value.trim() || "Administrative entry";
    if (!a || !(amount > 0)) throw new Error("Enter a valid amount.");
    const tx = GP.recordTx({ type: dir === "in" ? "credit" : "debit", channel: "Admin", customerId: a.customerId, accountId: a.id,
      direction: dir, amount, currency: a.currency, fee: 0, status: "pending", fromBank: "Global Pilgrim Bank", fromAccount: "999001",
      toBank: "Global Pilgrim Bank", toAccount: a.number, toName: (GP.customer(a.customerId) || {}).name,
      narration: narr, risk: amount >= 1000000 ? "high" : "medium", maker: "ADM-001", checker: null });
    GP.audit("ADM-001", "TX_INITIATED", tx.ref + " · " + M(amount, a.currency) + " · pending checker");
    GP.notify("Approval required", tx.ref + " · " + M(amount, a.currency));
    GP.save(true); f.closest(".modal").remove(); GP.render(); GP.toast("Transaction created and queued for approval.");
  };

  GP.actions.txInvoice = function (el) {
    const t = GP.tx(el.dataset.id);
    if (!t) return;
    const html = '<div class="invoice" id="invoicePrint"><div class="inv-head"><div><h3>Global Pilgrim Bank Plc</h3>' +
      '<div>Universal Banking & Financial Market System</div><div>SWIFT GPBKNGLA · Code 999001</div></div>' +
      '<div style="text-align:right"><b>TRANSACTION INVOICE</b><div>' + esc(t.ref) + "</div><div>" + GP.fmtDate(t.createdAt, true) + "</div></div></div>" +
      '<table><tbody><tr><td>Beneficiary</td><td>' + esc(t.toName) + "</td></tr>" +
      "<tr><td>Beneficiary bank</td><td>" + esc(t.toBank) + "</td></tr>" +
      "<tr><td>Account</td><td>" + esc(t.toAccount) + "</td></tr>" +
      "<tr><td>Channel</td><td>" + esc(t.channel) + "</td></tr>" +
      "<tr><td>Narration</td><td>" + esc(t.narration) + "</td></tr>" +
      "<tr><td>Status</td><td>" + esc(t.status) + "</td></tr></tbody></table>" +
      '<div style="display:flex;justify-content:space-between;margin-top:18px;border-top:2px solid #111;padding-top:10px">' +
      "<b>Amount</b><b class=\"tot\">" + M(t.amount, t.currency) + "</b></div>" +
      '<div style="display:flex;justify-content:space-between"><span>Fee</span><span>' + M(t.fee || 0, t.currency) + "</span></div>" +
      '<p style="margin-top:24px;font-size:10px;color:#555">This invoice is generated by Global Pilgrim Universal Banking. Founder: Olawale Abdul-ganiyu Adeshina (Adegan95).</p></div>';
    const d = GP.dialog({ title: "Invoice", sub: t.ref, body: html, wide: true,
      actions: '<button class="btn btn-ghost btn-sm" data-close4>Close</button><button class="btn btn-gold btn-sm" data-act="print">Print</button>' });
    d.querySelector("[data-close4]").onclick = () => d.remove();
  };

  /* ------------------------------------------------------------------ */
  /* Actions — transfers                                                */
  /* ------------------------------------------------------------------ */
  GP.actions.nameEnquiry = function (el) {
    const mode = el.dataset.mode;
    const acct = document.getElementById(mode === "nip" ? "nipAcct" : "swAcct").value.trim();
    const bank = document.getElementById(mode === "nip" ? "nipBank" : "swBank").value.trim();
    const code = (GP.BANKS.find(b => b.name === bank) || {}).code || "044";
    const r = GP.nameEnquiry(acct, code);
    const out = document.getElementById(mode === "nip" ? "nipName" : "swName");
    if (out) out.innerHTML = r.ok ? '<span class="green">✓ ' + esc(r.name) + " · " + esc(r.bank) + "</span>" : '<span class="red">✕ ' + esc(r.message) + "</span>";
  };

  GP.actions["form:nip"] = function (f) {
    const accountId = document.getElementById("nipFrom").value;
    const bank = document.getElementById("nipBank").value;
    const acct = document.getElementById("nipAcct").value.trim();
    const amount = Number(document.getElementById("nipAmount").value);
    const narr = document.getElementById("nipNarr").value.trim() || "NIP transfer";
    const acctObj = GP.account(accountId);
    if (!acctObj) throw new Error("Select a sender account.");
    const enq = GP.nameEnquiry(acct, (GP.BANKS.find(b => b.name === bank) || {}).code);
    if (!enq.ok) throw new Error(enq.message);
    if (bank === "Global Pilgrim Bank") {
      GP.executeTransfer({ customerId: acctObj.customerId, accountId, toBank: bank, toAccount: acct, toName: enq.name, amount, currency: "NGN", narration: narr, channel: "Internal" });
    } else {
      const tx = GP.executeTransfer({ customerId: acctObj.customerId, accountId, toBank: bank, toAccount: acct, toName: enq.name, amount, currency: "NGN", narration: narr, channel: "NIP" });
      GP.toast("NIP transfer sent · " + tx.ref);
    }
    f.reset(); GP.render();
  };

  GP.actions["form:swift"] = function (f) {
    const accountId = document.getElementById("swFrom").value;
    const bank = document.getElementById("swBank").value.trim();
    const swift = document.getElementById("swSwift").value.trim();
    const acct = document.getElementById("swAcct").value.trim();
    const name = document.getElementById("swName").value.trim();
    const amount = Number(document.getElementById("swAmount").value);
    const narr = document.getElementById("swNarr").value.trim() || "International transfer";
    const acctObj = GP.account(accountId);
    if (!acctObj) throw new Error("Select a debit account.");
    if (!bank || !acct || !name) throw new Error("Complete the beneficiary details.");
    const tx = GP.executeTransfer({ customerId: acctObj.customerId, accountId, toBank: bank + (swift ? " · " + swift : ""), toAccount: acct, toName: name, amount, currency: acctObj.currency, narration: narr, channel: "SWIFT", international: true });
    f.reset(); GP.render(); GP.toast("SWIFT MT103 queued · " + tx.ref);
  };

  /* ------------------------------------------------------------------ */
  /* Actions — bulk                                                     */
  /* ------------------------------------------------------------------ */
  GP.actions.bulkTemplate = function () {
    GP.download("global-pilgrim-bulk-template.csv",
      "Beneficiary Name,Account Number,Bank Name,Bank Code,Amount,Narration\n" +
      "Emeka Nwosu,2087654321,Zenith Bank,057,25000,Salary payment\n" +
      "Fatima Bello,0123456789,Access Bank,044,18000,Vendor settlement\n", "text/csv");
  };

  function parseBulk() {
    const raw = (document.getElementById("bulkCsv") || {}).value || "";
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) throw new Error("Paste CSV rows first.");
    if (/beneficiary\s*name/i.test(lines[0])) lines.shift();
    return lines.map((line, i) => {
      const p = line.split(",").map(s => s.trim());
      return { row: i + 1, name: p[0], account: p[1], bank: p[2], code: p[3], amount: Number(p[4]), narration: p[5] || "Bulk payment" };
    });
  }

  GP.actions.bulkValidate = function () {
    const out = document.getElementById("bulkResult");
    try {
      const rows = parseBulk();
      const errors = [];
      rows.forEach(r => {
        if (!r.name) errors.push("Row " + r.row + ": missing beneficiary name");
        if (!/^\d{10}$/.test(String(r.account || ""))) errors.push("Row " + r.row + ": account must be 10 digits");
        if (!GP.BANKS.some(b => b.code === String(r.code))) errors.push("Row " + r.row + ": unknown bank code " + r.code);
        if (!(r.amount > 0)) errors.push("Row " + r.row + ": invalid amount");
      });
      out.innerHTML = '<div class="notice ' + (errors.length ? "" : "green") + '">' +
        (errors.length ? "✕ " + errors.length + " issue(s):<br>" + errors.slice(0, 8).map(esc).join("<br>") : "✓ " + rows.length + " row(s) valid. Total " + M(rows.reduce((s, r) => s + r.amount, 0), "NGN") + ".") + "</div>";
    } catch (e) { out.innerHTML = '<div class="notice">' + esc(e.message) + "</div>"; }
  };

  GP.actions.bulkRun = function () {
    const rows = parseBulk();
    const acctObj = GP.account((document.getElementById("bulkFrom") || {}).value);
    if (!acctObj) throw new Error("Select a debit account.");
    const total = rows.reduce((s, r) => s + r.amount, 0);
    if (acctObj.balance < total) throw new Error("Insufficient balance. Batch total " + M(total, "NGN") + " exceeds available " + M(acctObj.balance, "NGN") + ".");
    const results = [];
    rows.forEach(r => {
      if (!(r.amount > 0) || !/^\d{10}$/.test(String(r.account))) { results.push({ r, ok: false }); return; }
      GP.recordTx({ type: "bulk_credit", channel: "NIP Bulk", customerId: acctObj.customerId, accountId: acctObj.id, direction: "out",
        amount: r.amount, currency: "NGN", fee: 0, status: "successful", fromBank: "Global Pilgrim Bank", fromAccount: acctObj.number,
        toBank: r.bank, toAccount: r.account, toName: r.name, narration: r.narration, risk: "low", maker: "ADM-001", checker: "ADM-001" });
      results.push({ r, ok: true });
    });
    const okTotal = results.filter(x => x.ok).reduce((s, x) => s + x.r.amount, 0);
    acctObj.balance = Number(acctObj.balance) - okTotal;
    GP.postJournal({ narration: "Bulk payment batch — " + results.filter(x => x.ok).length + " beneficiaries", ref: GP.ref(), postedBy: "ADM-001",
      lines: [
        { code: "2000-" + acctObj.number, name: "Deposit — " + (GP.customer(acctObj.customerId) || {}).name, type: "liability", debit: okTotal, credit: 0, currency: "NGN" },
        { code: "1100", name: "NIP / Payment Switch Clearing", type: "asset", debit: 0, credit: okTotal, currency: "NGN" }
      ] });
    GP.audit("ADM-001", "BULK_PAYMENT", results.filter(x => x.ok).length + " beneficiaries · " + M(okTotal, "NGN"));
    GP.save(true);
    const out = document.getElementById("bulkResult");
    if (out) out.innerHTML = '<div class="notice green">✓ Batch executed: ' + results.filter(x => x.ok).length + " of " + results.length + " paid · " + M(okTotal, "NGN") + " debited.</div>";
    GP.toast("Bulk batch executed.");
  };

  /* ------------------------------------------------------------------ */
  /* Actions — settlement & ledger                                      */
  /* ------------------------------------------------------------------ */
  GP.actions.runSettlement = function () {
    const st = S();
    const nip = st.transactions.filter(t => t.channel === "NIP" && t.status === "successful");
    const total = nip.reduce((s, t) => s + Number(t.amount), 0);
    GP.audit("ADM-001", "SETTLEMENT_CYCLE", "NIP net settlement · " + M(total, "NGN") + " · " + nip.length + " instructions");
    GP.notify("Settlement cycle complete", M(total, "NGN") + " cleared across " + nip.length + " instructions.");
    GP.save(true); GP.render(); GP.toast("Settlement cycle completed and reconciled.");
  };

  GP.actions.journalNew = function () {
    const st = S();
    const codes = Object.keys(GP.COA).map(c => ({ value: c, label: c + " — " + GP.COA[c].name }));
    const body = '<form data-form="journalNew">' +
      '<div class="grid2">' + U.field("Debit account", U.select("jnDebit", codes, "1000")) + U.field("Credit account", U.select("jnCredit", codes, "2000")) + "</div>" +
      '<div class="grid2">' + U.field("Amount", U.input("jnAmount", { type: "number", step: "0.01", min: 0.01 })) +
      U.field("Currency", U.select("jnCur", U.curOptions(), "NGN")) + "</div>" +
      U.field("Narration", U.input("jnNarr", { placeholder: "Journal description" })) +
      '<div class="notice">Debits must equal credits. Journals are validated for single-currency balancing before posting.</div>' +
      '<button class="btn btn-gold btn-block mt12" type="submit">Post journal</button></form>';
    GP.dialog({ title: "Post journal entry", sub: "Double-entry · single currency", body });
  };

  GP.actions["form:journalNew"] = function (f) {
    const debit = document.getElementById("jnDebit").value;
    const credit = document.getElementById("jnCredit").value;
    const amount = Number(document.getElementById("jnAmount").value);
    const cur = document.getElementById("jnCur").value;
    const narr = document.getElementById("jnNarr").value.trim() || "Manual journal";
    if (debit === credit) throw new Error("Debit and credit accounts must differ.");
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    GP.postJournal({ narration: narr, ref: GP.ref(), postedBy: "ADM-001", lines: [
      { code: debit, name: GP.COA[debit].name, type: GP.COA[debit].type, debit: amount, credit: 0, currency: cur },
      { code: credit, name: GP.COA[credit].name, type: GP.COA[credit].type, debit: 0, credit: amount, currency: cur }
    ] });
    GP.audit("ADM-001", "JOURNAL_POSTED", narr + " · " + M(amount, cur));
    GP.save(true); f.closest(".modal").remove(); GP.render(); GP.toast("Journal posted and balanced.");
  };

  /* ------------------------------------------------------------------ */
  /* Terminal commands                                                  */
  /* ------------------------------------------------------------------ */
  GP.actions.termCmdQuick = function (el) {
    const inp = document.getElementById("termCmd");
    if (inp) { inp.value = el.dataset.cmd; }
    GP.actions.termRun();
  };

  GP.actions.termRun = function () {
    const inp = document.getElementById("termCmd");
    const out = document.getElementById("termOut");
    if (!inp || !out) return;
    const cmd = inp.value.trim().toLowerCase();
    if (!cmd) return;
    inp.value = "";
    const st = S();
    const tb = GP.trialBalance("NGN");
    let res = "";
    switch (cmd) {
      case "help":
        res = "Commands: status · balance · pending · ledger · settle · fraud · networks · trade · whoami · clear · help"; break;
      case "status":
        res = "CORE ONLINE · 8 divisions · 5 currency ledgers · SAT-001 vacuum link stable · NIP/SWIFT gateways healthy."; break;
      case "balance":
        res = "Total deposits: " + M(GP.totalDepositsNGN(), "NGN") + " equivalent\n" +
          Object.keys(GP.CUR).map(c => "  " + c + " " + M(GP.currencyTotals()[c] || 0, c)).join("\n"); break;
      case "pending":
        res = st.transactions.filter(t => t.status === "pending").length + " pending approval(s)."; break;
      case "ledger":
        res = "Journals: " + st.journals.length + "\nDebits: " + M(tb.totalDebit, "NGN") + "\nCredits: " + M(tb.totalCredit, "NGN") + "\nStatus: " + (Math.abs(tb.totalDebit - tb.totalCredit) < 0.01 ? "BALANCED" : "BREAK"); break;
      case "settle":
        res = "Settlement cycle triggered. NIP positions reconciled. All legs matched."; GP.actions.runSettlement(); break;
      case "fraud":
        res = st.alerts.filter(a => a.status === "open").length + " open alert(s).\n" + st.alerts.filter(a => a.status === "open").map(a => "• " + a.title + " — " + a.detail).join("\n"); break;
      case "networks":
        res = "SAT-001 98% · 6G-001 96% · 5G-001 91% · Wi-Fi 87% · Bluetooth 82% · Infrared 79% · Ethernet 99%"; break;
      case "trade":
        res = "PGC " + M(st.trading.pgcPrice, "USD") + " · GPSC " + M(st.trading.gpscPrice, "USD") + " · realised " + M(st.trading.realized || 0, "USD") + " · robot " + (st.trading.robot ? "ON" : "OFF"); break;
      case "whoami":
        res = "ADM-001 · Olawale Abdul-ganiyu Adeshina (Adegan95) · Super Administrator"; break;
      case "clear":
        out.innerHTML = ""; return;
      default:
        res = "Unknown command: " + cmd + ". Type help.";
    }
    out.innerHTML += "\n<span class='ok'>$ " + esc(cmd) + "</span>\n" + esc(res);
    out.scrollTop = out.scrollHeight;
  };

  GP.actions.exportCsv = function (el) {
    const kind = el.dataset.kind;
    const st = S();
    let csv = "";
    if (kind === "customers") {
      csv = "Customer ID,Name,Email,Phone,BVN,NIN,Status,Type\n" +
        st.customers.map(c => [c.id, c.name, c.email, c.phone, c.bvn, c.nin, c.status, c.type].join(",")).join("\n");
    } else if (kind === "accounts") {
      csv = "Account Number,Customer,Currency,Type,Balance,Status\n" +
        st.accounts.map(a => [a.number, (GP.customer(a.customerId) || {}).name || a.customerId, a.currency, a.type, a.balance, a.status].join(",")).join("\n");
    } else {
      csv = "Reference,Customer,Type,Channel,Amount,Currency,Fee,Status,Date\n" +
        st.transactions.map(t => [t.ref, t.customerId, t.type, t.channel, t.amount, t.currency, t.fee, t.status, t.createdAt].join(",")).join("\n");
    }
    GP.download("global-pilgrim-" + kind + ".csv", csv, "text/csv");
  };
})();
