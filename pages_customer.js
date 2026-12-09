/* ============================================================================
   GLOBAL PILGRIM — pages_customer.js
   Customer dashboard, accounts, transfers, statements, profile, security,
   plus the shared live chat module used by both roles.
   ============================================================================ */
(function () {
  "use strict";
  const GP = window.GP, U = GP.ui, esc = GP.esc;
  const S = () => GP.state();
  const M = GP.money;
  const isAdmin = () => GP.session && GP.session.role === "admin";
  const me = () => (GP.session ? GP.customer(GP.session.id) : null);
  const myAccounts = () => (GP.session ? GP.accountsOf(GP.session.id) : []);

  const adminPages = {
    accounts: GP.pages.accounts,
    transactions: GP.pages.transactions,
    statements: GP.pages.statements,
    trading: GP.pages.trading,
    wallets: GP.pages.wallets
  };

  function card(title, sub, body, actions) {
    return '<div class="card"><div class="card-head"><div><div class="card-title">' + esc(title) + "</div>" +
      (sub ? '<div class="card-sub">' + esc(sub) + "</div>" : "") + "</div>" +
      (actions ? '<div class="flex gap6" style="flex-wrap:wrap">' + actions + "</div>" : "") + "</div>" + body + "</div>";
  }

  function ngnEquiv(cid) {
    const rates = { NGN: 1, USD: 1540, GBP: 1950, CNY: 212, EUR: 1670 };
    return GP.accountsOf(cid).reduce((s, a) => s + Number(a.balance || 0) * (rates[a.currency] || 1), 0);
  }

  function myTx() {
    return S().transactions.filter(t => t.customerId === GP.session.id);
  }

  /* ==================================================================== */
  /* CUSTOMER HOME                                                        */
  /* ==================================================================== */
  GP.pages.home = function () {
    const c = me();
    if (!c) return U.empty("Customer profile not found.");
    const accts = myAccounts();
    const txs = myTx();
    const pending = txs.filter(t => t.status === "pending");
    const st = S();
    const pgc = st.instruments.find(i => i.symbol === "PGC") || { price: 0.5 };
    const positions = (st.trading.positions || []).filter(p => p.customerId === c.id);
    const unrl = positions.reduce((s, p) => {
      const inst = st.instruments.find(i => i.symbol === p.symbol) || { price: p.entry };
      return s + (inst.price - p.entry) * p.qty;
    }, 0);

    const acctCards = accts.map(a =>
      '<div class="acct-card"><div class="flex between" style="align-items:flex-start">' +
      '<div><div class="tiny muted">' + esc(a.type) + " · " + esc(a.currency) + "</div>" +
      '<div class="mono" style="font-size:13px;margin-top:4px">' + esc(a.number) + "</div></div>" +
      U.badge(a.status) + "</div>" +
      '<div style="font-family:var(--display);font-size:24px;font-weight:600;margin:16px 0 4px">' + M(a.balance, a.currency) + "</div>" +
      '<div class="tiny muted">Available balance · ' + esc(a.branch || "Lagos HQ") + "</div></div>").join("");

    const recent = txs.slice(0, 6).map(t =>
      '<div class="act-row"><div class="act-ico">' + (t.direction === "in" ? "↓" : "↑") + "</div>" +
      '<div class="act-main"><b>' + esc(t.narration || t.type) + "</b>" +
      '<span>' + esc(t.toBank || t.fromBank || "") + " · " + GP.fmtDate(t.createdAt, true) + "</span></div>" +
      '<div class="act-amt ' + (t.direction === "in" ? "green" : "") + '">' + (t.direction === "in" ? "+" : "−") +
      M(t.amount, t.currency) + "</div></div>").join("");

    return U.head("Welcome, " + c.firstName, "Your Global Pilgrim relationship at a glance.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="statements">Statement</button>' +
      '<button class="btn btn-gold btn-sm" data-act="navigate" data-page="transfer">Send money</button>') +
      (!c.activationPaid ? '<div class="notice" style="margin-bottom:16px">Your account is not yet activated. Outbound transfers are locked until you receive an inbound funding from another bank. ' +
        '<button class="btn btn-gold btn-xs" style="margin-left:10px" data-act="fundAccount">Fund / activate now</button></div>' : "") +
      '<div class="kpi-grid">' +
      U.kpi("Total balance (NGN equiv.)", M(ngnEquiv(c.id), "NGN"), accts.length + " account(s)", "emerald") +
      U.kpi("Profit balance", M(c.profitBalance || 0, "USD"), "Trading profit · segregated", "gold") +
      U.kpi("Pending transactions", String(pending.length), pending.length ? "Awaiting approval" : "Nothing pending", pending.length ? "gold" : "emerald") +
      U.kpi("Pilgrim Coin", M(pgc.price, "USD"), "Robot " + (st.trading.robot ? "active" : "paused"), "gold") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Your Accounts", "NUBAN accounts across five currencies",
        accts.length ? '<div class="acct-grid">' + acctCards + "</div>" : U.empty("No accounts yet.")) +
      card("Quick Actions", "Everyday banking",
        '<div class="quick-grid">' +
        [["transfer", "↗", "Send money"], ["accounts", "▤", "Accounts"], ["cards", "💳", "Cards"],
          ["trading", "📈", "Trading"], ["wallets", "⛏", "Mine wallet"], ["chat", "💬", "Support"]]
          .map(q => '<button class="quick" data-act="navigate" data-page="' + q[0] + '">' +
            '<span class="qi">' + q[1] + "</span><span>" + q[2] + "</span></button>").join("") + "</div>" +
        '<div style="margin-top:16px">' +
        U.stat("Customer ID", esc(c.id)) +
        U.stat("Tier", "Tier " + c.tier) +
        U.stat("BVN", "•••••" + String(c.bvn).slice(-4)) +
        U.stat("Open positions", String(positions.length)) +
        U.stat("Unrealised P&L", M(unrl, "USD"), unrl >= 0 ? "green" : "red") + "</div>") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Balance Trend", "Last 14 days (NGN equivalent)",
        '<div class="chart-box"><canvas id="homeChart"></canvas></div>') +
      card("Recent Activity", "Latest postings",
        recent ? '<div class="activity">' + recent + "</div>" : U.empty("No transactions yet.")) +
      "</div>" +
      card("Market Snapshot", "Live instrument prices",
        U.table(["Symbol", "Instrument", "Market", "Price", "Change"], st.instruments.slice(0, 6).map(i => {
          const chg = i.prev ? ((i.price - i.prev) / i.prev) * 100 : 0;
          return ['<b class="mono">' + esc(i.symbol) + "</b>", esc(i.name), esc(i.market),
            '<span class="mono">' + M(i.price, i.currency) + "</span>",
            '<span class="' + (chg >= 0 ? "green" : "red") + ' mono tiny">' + GP.pct(chg) + "</span>"];
        }), "No market data."));
  };

  GP.after.home = function () {
    const accts = myAccounts();
    const base = ngnEquiv(GP.session.id);
    const series = [];
    for (let i = 13; i >= 0; i--) series.push(Math.max(0, base * (0.82 + (13 - i) * 0.014) + Math.sin(i) * base * 0.02));
    GP.lineChart(document.getElementById("homeChart"), [
      { data: series, color: "#e8b64c", fill: "rgba(232,182,76,.24)" }
    ]);
  };

  /* ==================================================================== */
  /* CUSTOMER ACCOUNTS                                                    */
  /* ==================================================================== */
  GP.pages.accounts = function () {
    if (isAdmin()) return adminPages.accounts();
    const c = me();
    const accts = myAccounts();
    const rows = accts.map(a => [
      '<div class="mono" style="font-size:12px">' + esc(a.number) + "</div>",
      '<span class="badge gold">' + esc(a.currency) + "</span>",
      esc(a.type),
      '<span class="mono">' + M(a.balance, a.currency) + "</span>",
      '<span class="mono tiny">' + M(a.limit || 0, a.currency) + "</span>",
      U.badge(a.status),
      '<div class="flex gap6">' +
      '<button class="btn btn-ghost btn-xs" data-act="acctDetail" data-id="' + a.id + '">Details</button>' +
      '<button class="btn btn-gold btn-xs" data-act="acctStatement" data-id="' + a.id + '">Statement</button></div>'
    ]);

    return U.head("My Accounts", "NUBAN accounts in NGN, USD, GBP, CNY and EUR. Balances are controlled exclusively by Global Pilgrim Bank.",
      '<button class="btn btn-gold btn-sm" data-act="fundAccount">Fund account</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Accounts", String(accts.length), "All currencies", "emerald") +
      U.kpi("Total (NGN equiv.)", M(ngnEquiv(c.id), "NGN"), "Consolidated position", "gold") +
      U.kpi("Primary account", (GP.primaryAccount(c.id) || {}).number || "—", "NGN current", "emerald") +
      U.kpi("KYC tier", "Tier " + c.tier, c.kyc.bvn && c.kyc.nin ? "Fully verified" : "Incomplete", c.kyc.bvn && c.kyc.nin ? "emerald" : "red") +
      "</div>" +
      card("Account Portfolio", "You cannot edit your own credit or debit balance",
        U.table([
          { label: "Account number" }, { label: "Currency" }, { label: "Type" },
          { label: "Balance", align: "right" }, { label: "Limit", align: "right" },
          { label: "Status" }, { label: "" }
        ], rows, "No accounts.")) +
      '<div class="dash-grid" style="margin-top:16px">' +
      card("Deposit Protection", "How your money is held",
        U.stat("Bank", "Global Pilgrim Bank Plc") +
        U.stat("Licence category", "International (reference)") +
        U.stat("Deposit insurance", "NDIC framework") +
        U.stat("Ledger", "Double-entry · reconciled daily") +
        '<div class="notice blue" style="margin-top:12px">Balances shown are derived from posted ledger entries. Only authorised bank officers may adjust credit or debit positions, and every adjustment is audited.</div>') +
      card("Currency Wallets", "Domiciliary accounts",
        '<div class="mini-list">' + Object.keys(GP.CUR).map(cur => {
          const a = accts.find(x => x.currency === cur);
          return '<div class="mini-row"><span class="lbl">' + GP.CUR[cur].flag + " " + cur + " — " + GP.CUR[cur].name + "</span>" +
            '<span class="val">' + (a ? M(a.balance, cur) : '<span class="muted tiny">Not opened</span>') + "</span></div>";
        }).join("") + "</div>") +
      "</div>";
  };

  GP.actions.acctDetail = function (el) {
    const a = GP.account(el.dataset.id);
    if (!a) return;
    const c = GP.customer(a.customerId);
    const d = GP.dialog({
      title: "Account " + a.number,
      sub: a.type + " · " + a.currency + " · " + a.status,
      body: U.stat("Account holder", esc(c ? c.name : "—")) +
        U.stat("Account number", esc(a.number)) +
        U.stat("Currency", esc(a.currency)) +
        U.stat("Type", esc(a.type)) +
        U.stat("Balance", M(a.balance, a.currency), "green") +
        U.stat("Transaction limit", M(a.limit || 0, a.currency)) +
        U.stat("Branch", esc(a.branch || "Lagos HQ")) +
        U.stat("Opened", GP.fmtDate(a.openedAt)),
      actions: '<button class="btn btn-gold btn-sm" data-close2>Close</button>'
    });
    d.querySelector("[data-close2]").onclick = () => d.closeDialog();
  };

  GP.actions.acctStatement = function (el) {
    GP._stmtAcct = el.dataset.id;
    GP.navigate("statements");
  };

  /* ==================================================================== */
  /* TRANSFER                                                             */
  /* ==================================================================== */
  GP.pages.transfer = function () {
    const c = me();
    const accts = myAccounts().filter(a => a.status === "active");
    const locked = !c.activationPaid || c.status !== "active";

    return U.head("Transfer Money", "Local NIP transfers and international SWIFT payments with live name enquiry.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="transactions">History</button>') +
      (locked ? '<div class="notice" style="margin-bottom:16px">Outbound transfers are locked. Fund your account from another bank (ATM or transfer) to activate it. ' +
        '<button class="btn btn-gold btn-xs" style="margin-left:10px" data-act="fundAccount">Fund now</button></div>' : "") +
      '<div class="dash-grid">' +
      card("New Transfer", "All fields are validated before posting",
        '<form data-form="transfer">' +
        U.field("From account", U.select("trFrom", accts.map(a => ({ value: a.id, label: a.number + " · " + a.currency + " · " + M(a.balance, a.currency) })))) +
        U.field("Transfer type", U.select("trType", [
          { value: "local", label: "Local — NIP / NIBSS" },
          { value: "internal", label: "Internal — Global Pilgrim" },
          { value: "international", label: "International — SWIFT" }
        ])) +
        U.field("Beneficiary bank", U.select("trBank", U.bankOptions(), "Global Pilgrim Bank")) +
        U.field("Beneficiary account / IBAN", U.input("trAcct", { placeholder: "10-digit NUBAN or IBAN" })) +
        '<div class="flex gap10" style="align-items:flex-end">' +
        '<div style="flex:1">' + U.field("Beneficiary name", U.input("trName", { placeholder: "Verified name appears here" })) + "</div>" +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="verifyName" style="margin-bottom:16px">Verify</button></div>' +
        U.field("Amount", U.input("trAmount", { type: "number", placeholder: "0.00", min: 0, step: "0.01" })) +
        U.field("Narration", U.input("trNote", { placeholder: "What is this payment for?" })) +
        '<div id="intlFields" class="hidden">' +
        U.field("SWIFT / BIC", U.input("trSwift", { placeholder: "GPBKNGLA" })) +
        U.field("BIN", U.input("trBin", { placeholder: "453911" })) +
        U.field("Swiss clearing code", U.input("trSwiss", { placeholder: "CH-00000" })) +
        "</div>" +
        U.field("Alert me by", U.select("trAlert", ["SMS and email", "SMS only", "Email only"])) +
        '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="navigate" data-page="home">Cancel</button>' +
        '<button type="submit" class="btn btn-gold btn-sm">Send payment</button></div></form>') +
      card("Payment Rail", "How your money moves",
        U.flow([
          { title: "You", desc: "Initiate from your Global Pilgrim account" },
          { title: "Bank A", desc: "Debit and validate the instruction" },
          { title: "Payment Switch", desc: "NIBSS / NIP routing and name check" },
          { title: "Bank B", desc: "Beneficiary institution receives funds" },
          { title: "Settlement", desc: "Clearing and net settlement" },
          { title: "Central Bank", desc: "Oversight and finality" },
          { title: "Alert", desc: "SMS and email confirmation to you" }
        ], 1) +
        '<div style="margin-top:16px">' +
        U.stat("Local fee", M(52.5, "NGN")) +
        U.stat("International fee", M(2500, "NGN")) +
        U.stat("Cut-off", "16:00 WAT · T+0 intraday") +
        U.stat("Session", "NIP-XXXXXX") + "</div>") +
      "</div>" +
      card("Beneficiary Verification", "NIP name enquiry result",
        '<div id="nameResult" class="empty">Enter a beneficiary account number and press Verify.</div>');
  };

  GP.actions.verifyName = function () {
    const bankSel = document.getElementById("trBank");
    const acct = document.getElementById("trAcct");
    const name = document.getElementById("trName");
    const box = document.getElementById("nameResult");
    if (!acct || !box) return;
    const bank = S().institutions.find(i => i.name === (bankSel ? bankSel.value : "")) || {};
    const res = GP.nameEnquiry(acct.value, bank.code || "999001");
    if (!res.ok) { box.className = "notice"; box.textContent = res.message; return; }
    if (name) name.value = res.name;
    box.className = "notice green";
    box.innerHTML = "✓ Verified: <b>" + esc(res.name) + "</b> · " + esc(res.bank) + " (" + esc(res.code) + ") · " + esc(res.number);
    GP.toast("Beneficiary verified.");
  };

  GP.actions["form:transfer"] = function (f) {
    const type = f.querySelector("#trType").value;
    const acctId = f.querySelector("#trFrom").value;
    const account = GP.account(acctId);
    if (!account) throw new Error("Select a source account.");
    const bank = f.querySelector("#trBank").value;
    const toAcct = f.querySelector("#trAcct").value.trim();
    const toName = f.querySelector("#trName").value.trim() || "Beneficiary";
    const amount = Number(f.querySelector("#trAmount").value);
    const note = f.querySelector("#trNote").value.trim() || "Transfer";
    if (!toAcct) throw new Error("Enter the beneficiary account.");
    const internal = type === "internal" || bank === "Global Pilgrim Bank";
    const tx = GP.executeTransfer({
      customerId: GP.session.id, accountId: acctId, toBank: internal ? "Global Pilgrim Bank" : bank,
      toAccount: toAcct, toName, amount, currency: account.currency, narration: note,
      channel: type === "international" ? "SWIFT" : internal ? "Internal" : "NIP",
      international: type === "international"
    });
    GP.toast("Payment sent · " + tx.ref);
    GP.navigate("transactions");
  };

  GP.actions.fundAccount = function () {
    const accts = myAccounts();
    const d = GP.dialog({
      title: "Fund / activate account",
      sub: "Inbound funding from another bank activates outbound transfers",
      body: '<form data-form="fundAccount">' +
        U.field("Destination account", U.select("faAcct", accts.map(a => ({ value: a.id, label: a.number + " · " + a.currency })))) +
        U.field("Amount", U.input("faAmount", { type: "number", value: "50000", min: 1 })) +
        U.field("Funding source", U.select("faBank", ["ATM deposit", "Bank transfer", "Mobile money", "Cash agent"], "Bank transfer")) +
        U.field("Originating bank", U.select("faFrom", U.bankOptions(), "Zenith Bank")) +
        U.field("Reference", U.input("faRef", { placeholder: "Optional sender reference" })) +
        '<div class="notice blue">The credit posts only after the payment switch confirms the inbound value and an authorised officer approves it. Your account then becomes active for outbound transfers.</div>' +
        '<div class="flex gap10 mt16" style="justify-content:flex-end">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-cancel>Cancel</button>' +
        '<button type="submit" class="btn btn-gold btn-sm">Submit funding</button></div></form>'
    });
    d.querySelector("[data-cancel]").onclick = () => d.closeDialog();
  };

  GP.actions["form:fundAccount"] = function (f) {
    const st = S();
    const acct = GP.account(f.querySelector("#faAcct").value);
    if (!acct) throw new Error("Select an account.");
    const amount = Number(f.querySelector("#faAmount").value);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    const bank = f.querySelector("#faFrom").value;
    const tx = GP.recordTx({
      type: "activation", channel: "Inbound", customerId: GP.session.id, accountId: acct.id,
      direction: "in", amount, currency: acct.currency, fee: 0, status: "pending",
      fromBank: bank, fromAccount: "—", toBank: "Global Pilgrim Bank", toAccount: acct.number,
      toName: (me() || {}).name || "Customer",
      narration: "Inbound funding from " + bank + (f.querySelector("#faRef").value ? " · " + f.querySelector("#faRef").value : ""),
      risk: amount >= 1000000 ? "high" : "low", maker: GP.session.id, checker: null,
      sessionId: "FUND-" + Date.now().toString(36).toUpperCase()
    });
    GP.audit(GP.session.id, "FUNDING_INITIATED", tx.ref + " · " + M(amount, acct.currency) + " from " + bank);
    GP.notify("Inbound funding pending", M(amount, acct.currency) + " awaiting switch confirmation.");
    GP.save(true);
    const d = document.querySelector(".modal.open"); if (d) d.remove();
    GP.toast("Funding submitted. Awaiting switch confirmation.");
    GP.render();
  };

  /* ==================================================================== */
  /* CUSTOMER TRANSACTIONS                                                */
  /* ==================================================================== */
  GP.pages.transactions = function () {
    if (isAdmin()) return adminPages.transactions();
    const txs = myTx();
    const rows = txs.map(t => [
      '<div class="mono tiny">' + esc(t.ref) + "</div>" +
      '<div class="tiny muted">' + GP.fmtDate(t.createdAt, true) + "</div>",
      '<div style="font-size:12px">' + esc(t.narration || t.type) + "</div>" +
      '<div class="tiny muted">' + esc(t.channel) + " · " + esc(t.type) + "</div>",
      esc(t.direction === "in" ? (t.fromBank || "—") : (t.toBank || "—")),
      '<b class="mono ' + (t.direction === "in" ? "green" : "") + '">' +
      (t.direction === "in" ? "+" : "−") + M(t.amount, t.currency) + "</b>",
      U.badge(t.status),
      '<button class="btn btn-ghost btn-xs" data-act="ctxView" data-id="' + t.id + '">Receipt</button>'
    ]);

    return U.head("Transactions", "Every posting on your accounts with full audit references.",
      '<button class="btn btn-ghost btn-sm" data-act="exportMyTx">Export CSV</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Transactions", String(txs.length), "All time", "emerald") +
      U.kpi("Inbound", String(txs.filter(t => t.direction === "in").length), "Credits received", "emerald") +
      U.kpi("Outbound", String(txs.filter(t => t.direction === "out").length), "Debits sent", "gold") +
      U.kpi("Pending", String(txs.filter(t => t.status === "pending").length), "Awaiting approval", "red") +
      "</div>" +
      card("Transaction History", "Newest first",
        U.table([
          { label: "Reference" }, { label: "Description" }, { label: "Counterparty" },
          { label: "Amount", align: "right" }, { label: "Status" }, { label: "" }
        ], rows, "No transactions yet."));
  };

  GP.actions.exportMyTx = function () {
    const rows = myTx();
    const csv = "reference,date,type,channel,direction,amount,currency,fee,status,counterparty,narration\n" +
      rows.map(t => [t.ref, t.createdAt, t.type, t.channel, t.direction, t.amount, t.currency, t.fee, t.status,
        '"' + String(t.direction === "in" ? t.fromBank : t.toBank).replace(/"/g, '""') + '"',
        '"' + String(t.narration).replace(/"/g, '""') + '"'].join(",")).join("\n");
    GP.download("global-pilgrim-transactions.csv", csv);
  };

  GP.actions.ctxView = function (el) {
    const t = GP.tx(el.dataset.id);
    if (!t) return;
    const c = GP.customer(t.customerId);
    const d = GP.dialog({
      title: "Transaction receipt",
      sub: t.ref + " · " + t.status,
      body: '<div class="receipt">' +
        [["Reference", t.ref], ["Date & time", GP.fmtDate(t.createdAt, true)], ["Type", t.type],
          ["Channel", t.channel], ["From bank", t.fromBank], ["From account", t.fromAccount],
          ["To bank", t.toBank], ["To account", t.toAccount], ["Beneficiary", t.toName],
          ["Amount", M(t.amount, t.currency)], ["Fee", M(t.fee, t.currency)], ["Currency", t.currency],
          ["Narration", t.narration], ["Status", t.status], ["Session ID", t.sessionId],
          ["Account holder", c ? c.name : "—"]]
          .map(r => '<div class="r-row"><span>' + esc(r[0]) + "</span><b>" + esc(r[1]) + "</b></div>").join("") +
        "</div>",
      actions: '<button class="btn btn-ghost btn-sm" data-act="print">Print</button>' +
        '<button class="btn btn-gold btn-sm" data-close2>Close</button>'
    });
    d.querySelector("[data-close2]").onclick = () => d.closeDialog();
  };

  /* ==================================================================== */
  /* CUSTOMER STATEMENTS                                                  */
  /* ==================================================================== */
  GP.pages.statements = function () {
    if (isAdmin()) return adminPages.statements();
    const accts = myAccounts();
    const sel = GP._stmtAcct || (accts[0] || {}).id;
    const acct = GP.account(sel) || accts[0];
    if (!acct) return U.empty("No account available.");
    const txs = S().transactions.filter(t => t.accountId === acct.id || t.customerId === GP.session.id);
    let running = Number(acct.balance);
    const rows = txs.map(t => {
      const signed = t.direction === "in" ? Number(t.amount) : -Number(t.amount);
      const bal = running;
      running -= signed;
      return [
        GP.fmtDate(t.createdAt, true),
        '<span class="mono tiny">' + esc(t.ref) + "</span>",
        esc(t.narration || t.type),
        '<span class="mono ' + (signed >= 0 ? "green" : "") + '">' + (signed >= 0 ? "+" : "−") + M(Math.abs(signed), t.currency) + "</span>",
        '<span class="mono">' + M(bal, t.currency) + "</span>"
      ];
    });

    return U.head("Statements", "Account statement with running balance. Download or print for official use.",
      '<button class="btn btn-ghost btn-sm" data-act="downloadStatement">Download CSV</button>' +
      '<button class="btn btn-gold btn-sm" data-act="print">Print</button>') +
      '<div class="card" style="margin-bottom:16px"><div class="flex gap10" style="flex-wrap:wrap;align-items:flex-end">' +
      '<div style="min-width:260px"><label class="tiny muted">Account</label>' +
      '<select class="input" id="stmtAcct">' + accts.map(a =>
        '<option value="' + a.id + '"' + (a.id === acct.id ? " selected" : "") + ">" + a.number + " · " + a.currency + " · " + a.type + "</option>").join("") +
      "</select></div>" +
      '<button class="btn btn-ghost btn-sm" data-act="stmtSwitch">View statement</button>' +
      '<div style="margin-left:auto;text-align:right"><div class="tiny muted">Closing balance</div>' +
      '<div style="font-family:var(--display);font-size:22px">' + M(acct.balance, acct.currency) + "</div></div></div></div>" +
      card("Account Statement", (me() || {}).name + " · " + acct.number + " · " + acct.currency,
        U.table([
          { label: "Date" }, { label: "Reference" }, { label: "Description" },
          { label: "Amount", align: "right" }, { label: "Balance", align: "right" }
        ], rows, "No statement lines."));
  };

  GP.actions.stmtSwitch = function () {
    const sel = document.getElementById("stmtAcct");
    if (sel) GP._stmtAcct = sel.value;
    GP.render();
  };

  GP.actions.downloadStatement = function () {
    const acct = GP.account(GP._stmtAcct) || myAccounts()[0];
    if (!acct) return;
    const txs = S().transactions.filter(t => t.accountId === acct.id || t.customerId === GP.session.id);
    const csv = "date,reference,description,amount,currency,direction,status\n" + txs.map(t =>
      [t.createdAt, t.ref, '"' + String(t.narration).replace(/"/g, '""') + '"', t.amount, t.currency, t.direction, t.status].join(",")).join("\n");
    GP.download("statement-" + acct.number + ".csv", csv);
  };

  /* ==================================================================== */
  /* CUSTOMER TRADING                                                     */
  /* ==================================================================== */
  GP.pages.trading = function () {
    if (isAdmin()) return adminPages.trading();
    const st = S();
    const c = me();
    const tr = st.trading;
    const pgc = st.instruments.find(i => i.symbol === "PGC") || { price: 0.5 };
    const gpsc = st.instruments.find(i => i.symbol === "GPSC") || { price: 5 };
    const positions = (tr.positions || []).filter(p => p.customerId === c.id);
    const trades = (tr.trades || []).filter(t => t.customerId === c.id).slice(0, 10);
    const unrl = positions.reduce((s, p) => {
      const inst = st.instruments.find(i => i.symbol === p.symbol) || { price: p.entry };
      return s + (inst.price - p.entry) * p.qty;
    }, 0);

    const posRows = positions.map(p => {
      const inst = st.instruments.find(i => i.symbol === p.symbol) || { price: p.entry };
      const pnl = (inst.price - p.entry) * p.qty;
      return ['<b class="mono">' + esc(p.symbol) + "</b>", p.qty, M(p.entry, "USD"), M(inst.price, "USD"),
        '<span class="mono ' + (pnl >= 0 ? "green" : "red") + '">' + M(pnl, "USD") + "</span>",
        '<button class="btn btn-danger btn-xs" data-act="posClose" data-id="' + p.id + '">Sell</button>'];
    });

    return U.head("Trading", "Pilgrim Coin at $0.50 and Global Pilgrim Share at $5.00. Profit is credited to your segregated profit balance.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Prices</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Profit balance", M(c.profitBalance || 0, "USD"), "Withdrawable trading profit", "emerald") +
      U.kpi("Unrealised P&L", M(unrl, "USD"), positions.length + " position(s)", unrl >= 0 ? "emerald" : "red") +
      U.kpi("Pilgrim Coin", M(pgc.price, "USD"), "Issue price $0.50", "gold") +
      U.kpi("Pilgrim Share", M(gpsc.price, "USD"), "Capital share $5.00", "gold") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Price Chart", "PGC and GPSC · live",
        '<div class="chart-box"><canvas id="custPriceChart"></canvas></div>' +
        '<div class="chart-legend"><span><i style="background:#e8b64c"></i>PGC</span>' +
        '<span><i style="background:#22d3a5"></i>GPSC</span></div>') +
      card("Place Order", "Manual trading",
        '<form data-form="custTrade">' +
        U.field("Instrument", U.select("ctSym", [
          { value: "PGC", label: "PGC — Pilgrim Coin ($0.50)" },
          { value: "GPSC", label: "GPSC — Global Pilgrim Share ($5.00)" }
        ])) +
        U.field("Quantity", U.input("ctQty", { type: "number", value: "10", min: 1 })) +
        '<div class="notice blue">Buy orders debit your USD domiciliary account. Robot trading is ' +
        (tr.robot ? "active" : "paused") + ' and executes every 6 seconds.</div>' +
        '<button class="btn btn-emerald btn-sm mt16" type="submit">Buy</button></form>') +
      "</div>" +
      '<div class="dash-grid">' +
      card("My Positions", "Open exposure",
        U.table(["Symbol", "Qty", "Entry", "Mark", "P&L", ""], posRows, "No open positions.")) +
      card("My Trades", "Execution history",
        U.table(["Time", "Side", "Symbol", "Qty", "Price", "P&L"], trades.map(t => [
          '<span class="tiny mono">' + GP.fmtDate(t.at, true) + "</span>",
          '<span class="badge ' + (t.side === "BUY" ? "green" : "red") + '">' + t.side + "</span>",
          esc(t.symbol), t.qty, M(t.price, "USD"),
          '<span class="mono ' + (Number(t.pnl) >= 0 ? "green" : "red") + '">' + M(t.pnl || 0, "USD") + "</span>"
        ]), "No trades yet.")) +
      "</div>";
  };

  GP.after.trading = function () {
    if (isAdmin()) return;
    const st = S();
    const pgc = st.instruments.find(i => i.symbol === "PGC");
    const gpsc = st.instruments.find(i => i.symbol === "GPSC");
    if (pgc && gpsc) GP.lineChart(document.getElementById("custPriceChart"), [
      { data: pgc.history.slice(-48), color: "#e8b64c", fill: "rgba(232,182,76,.24)" },
      { data: gpsc.history.slice(-48), color: "#22d3a5", fill: "rgba(34,211,165,.14)" }
    ]);
  };

  GP.actions["form:custTrade"] = function (f) {
    const sym = f.querySelector("#ctSym").value;
    const qty = Number(f.querySelector("#ctQty").value);
    GP.openPosition(GP.session.id, sym, qty);
    GP.toast("Buy order executed.");
    GP.render();
  };

  /* ==================================================================== */
  /* CUSTOMER WALLETS                                                     */
  /* ==================================================================== */
  GP.pages.wallets = function () {
    if (isAdmin()) return adminPages.wallets();
    const st = S();
    const c = me();
    const rows = st.wallets.map(w => [
      '<div style="font-size:12.5px"><b>' + esc(w.country) + "</b></div>" +
      '<div class="tiny muted mono">' + esc(w.address) + "</div>",
      '<span class="badge gold">' + esc(w.currency) + "</span>",
      '<span class="badge blue">' + esc(w.network || "6G-001") + "</span>",
      '<span class="mono">' + Number(w.mined || 0) + "</span>",
      '<button class="btn btn-emerald btn-xs" data-act="walletMine" data-id="' + w.id + '">Mine ' + (w.rate || 50) + "</button>"
    ]);
    const folders = st.walletFolders || [];

    return U.head("Wallet Mining", "Each country wallet mines 50 units of its currency directly into your matching domiciliary account.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="accounts">View accounts</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Available wallets", String(st.wallets.length), "Country-specific", "emerald") +
      U.kpi("Yield per mine", "50 units", "Credited instantly", "gold") +
      U.kpi("Your profit balance", M(c.profitBalance || 0, "USD"), "Trading profit", "emerald") +
      U.kpi("Mining folders", String(folders.length), "Separate folder per country", "gold") +
      "</div>" +
      card("Country Wallets", "Select a wallet and mine to your domicile balance",
        U.table(["Wallet", "Currency", "Network", "Mined", ""], rows, "No wallets available.")) +
      '<div class="dash-grid" style="margin-top:16px">' +
      card("Mining Folders", "Your wallet addresses are organised by country",
        folders.length ? '<div class="mini-list">' + folders.map(f =>
          '<div class="mini-row"><span class="lbl">📁 ' + esc(f) + '</span><span class="val green">ACTIVE</span></div>').join("") + "</div>"
          : U.empty("A folder is created the first time you mine a wallet.")) +
      card("Network Routing", "Vacuum satellite network always on",
        '<div class="mini-list">' +
        [["SAT-001", "Vacuum orbit · always on"], ["6G-001", "Terrestrial 6G"],
          ["5G-001", "Densified edge"], ["4G-001", "LTE fallback"], ["WI-FI", "Branch mesh"],
          ["BLUETOOTH", "Device pairing"], ["INFRARED", "Proximity relay"], ["ETHERNET", "Core backbone"]]
          .map(n => '<div class="mini-row"><span class="lbl">' + n[0] + '</span><span class="val">' + n[1] + "</span></div>").join("") + "</div>") +
      "</div>";
  };

  /* ==================================================================== */
  /* PROFILE & KYC                                                        */
  /* ==================================================================== */
  GP.pages.profile = function () {
    const c = me();
    const kyc = c.kyc || {};
    const rows = [
      ["BVN", "•••••" + String(c.bvn).slice(-4), kyc.bvn],
      ["NIN", "•••••" + String(c.nin).slice(-4), kyc.nin],
      ["Phone number", c.phone, kyc.phone],
      ["Government ID", "Uploaded", kyc.id],
      ["Address", c.address, true],
      ["Proof of address", "Uploaded", true]
    ].map(r => [esc(r[0]), esc(r[1]), r[2] ? '<span class="badge green">Verified</span>' : '<span class="badge amber">Pending</span>']);

    return U.head("Profile & KYC", "Your identity, contact details and verification status.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="security">Security</button>') +
      '<div class="dash-grid">' +
      card("Personal Details", "Verified identity",
        U.stat("Full name", esc(c.name)) +
        U.stat("Customer ID", esc(c.id)) +
        U.stat("Alias", esc(c.alias || "—")) +
        U.stat("Email", esc(c.email)) +
        U.stat("Phone", esc(c.phone)) +
        U.stat("Occupation", esc(c.occupation || "—")) +
        U.stat("Address", esc(c.address || "—")) +
        U.stat("Member since", GP.fmtDate(c.createdAt)) +
        U.stat("Account status", esc(c.status), c.status === "active" ? "green" : "red") +
        U.stat("KYC tier", "Tier " + c.tier)) +
      card("Verification", "Bank-confirmed records",
        U.table(["Item", "Value", "Status"], rows, "No KYC records.") +
        '<div class="notice blue" style="margin-top:12px">BVN and NIN validity are confirmed by the bank against national registries. You cannot edit your own credit or debit balance.</div>') +
      "</div>" +
      '<div class="dash-grid">' +
      card("Update Contact Details", "Changes are logged and reviewed",
        '<form data-form="profile">' +
        U.field("Email address", U.input("pfEmail", { type: "email", value: c.email })) +
        U.field("Phone number", U.input("pfPhone", { value: c.phone })) +
        U.field("Address", U.input("pfAddr", { value: c.address || "" })) +
        U.field("Occupation", U.input("pfOcc", { value: c.occupation || "" })) +
        '<button class="btn btn-gold btn-sm" type="submit">Save changes</button></form>') +
      card("Change Password", "Minimum 8 characters",
        '<form data-form="password">' +
        U.field("Current password", U.input("pwCur", { type: "password" })) +
        U.field("New password", U.input("pwNew", { type: "password" })) +
        U.field("Confirm new password", U.input("pwCon", { type: "password" })) +
        '<button class="btn btn-gold btn-sm" type="submit">Update password</button></form>') +
      "</div>";
  };

  GP.actions["form:profile"] = function (f) {
    const c = me();
    c.email = f.querySelector("#pfEmail").value.trim() || c.email;
    c.phone = f.querySelector("#pfPhone").value.trim() || c.phone;
    c.address = f.querySelector("#pfAddr").value.trim();
    c.occupation = f.querySelector("#pfOcc").value.trim();
    GP.audit(c.id, "PROFILE_UPDATED", "Contact details updated by customer");
    GP.save(true);
    GP.toast("Profile updated.");
    GP.render();
  };

  GP.actions["form:password"] = function (f) {
    const c = me();
    const cur = f.querySelector("#pwCur").value;
    const nw = f.querySelector("#pwNew").value;
    const con = f.querySelector("#pwCon").value;
    if (cur !== c.password) throw new Error("Current password is incorrect.");
    if (nw.length < 8) throw new Error("New password must be at least 8 characters.");
    if (nw !== con) throw new Error("Passwords do not match.");
    c.password = nw;
    GP.audit(c.id, "PASSWORD_CHANGED", "Customer changed password");
    GP.save(true);
    GP.toast("Password updated.");
    f.reset();
  };

  /* ==================================================================== */
  /* SECURITY CENTER                                                      */
  /* ==================================================================== */
  GP.pages.security = function () {
    const c = me();
    const st = S();
    const sessions = st.sessions.filter(s => s.user === c.id || s.current);
    return U.head("Security Center", "Sessions, devices, limits and account protection.",
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="profile">Profile</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Account status", c.status === "active" ? "ACTIVE" : "RESTRICTED", "Bank-controlled", c.status === "active" ? "emerald" : "red") +
      U.kpi("MFA", "ENABLED", "Hardware key / OTP", "emerald") +
      U.kpi("Active sessions", String(sessions.length), "Device monitoring", "gold") +
      U.kpi("Last login", GP.fmtDate(st.admin.lastLogin, true), "Lagos, NG", "gold") +
      "</div>" +
      '<div class="dash-grid">' +
      card("Security Controls", "Applied to your account",
        '<div class="mini-list">' +
        [["Hardware security key / MFA", true], ["Device binding", true],
          ["Transaction notifications", true], ["Withdrawal limits", true],
          ["Fraud monitoring", st.settings.fraudMonitoring], ["International payments", c.tier >= 2]]
          .map(r => '<div class="mini-row"><span class="lbl">' + r[0] + '</span><span class="val ' +
            (r[1] ? "green" : "red") + '">' + (r[1] ? "ENABLED" : "OFF") + "</span></div>").join("") + "</div>") +
      card("Sessions & Devices", "Sign out unfamiliar devices",
        '<div class="mini-list">' + (sessions.length ? sessions.map(s =>
          '<div class="mini-row"><span class="lbl"><span><b style="color:var(--text)">' + esc(s.device) + "</b>" +
          '<div class="tiny muted">' + esc(s.ip) + " · " + esc(s.location) + " · " + GP.fmtDate(s.at, true) + "</div></span></span>" +
          '<span class="val ' + (s.current ? "green" : "") + '">' + (s.current ? "THIS DEVICE" : "ACTIVE") + "</span></div>").join("")
          : U.empty("No sessions recorded.")) + "</div>") +
      "</div>" +
      card("Account Limits", "Enforced automatically at posting",
        U.table(["Limit", "Value", "Enforcement"], [
          ["Per transaction (NGN)", M(5000000, "NGN"), '<span class="badge green">Automatic</span>'],
          ["Daily outbound (NGN)", M(20000000, "NGN"), '<span class="badge green">Automatic</span>'],
          ["International (USD)", M(50000, "USD"), '<span class="badge green">Automatic</span>'],
          ["ATM daily (NGN)", M(150000, "NGN"), '<span class="badge green">Automatic</span>'],
          ["Dual authorisation", M(st.settings.dualAuthThreshold, "NGN"), '<span class="badge gold">Maker–checker</span>']
        ], "No limits configured."));
  };

  /* ==================================================================== */
  /* LIVE CHAT (shared)                                                   */
  /* ==================================================================== */
  GP.pages.chat = function () {
    const st = S();
    let threads;
    if (isAdmin()) {
      threads = st.chats.slice();
    } else {
      threads = st.chats.filter(c => c.customerId === GP.session.id);
      if (!threads.length) {
        threads = [{ id: "CHT-" + GP.session.id, customerId: GP.session.id, updatedAt: GP.now(), messages: [] }];
      }
    }
    const sel = GP._chatSel && threads.find(t => t.customerId === GP._chatSel) ? GP._chatSel : (threads[0] || {}).customerId;
    const active = threads.find(t => t.customerId === sel);

    const list = threads.map(t => {
      const c = GP.customer(t.customerId);
      const last = t.messages[t.messages.length - 1];
      return '<button class="chat-person' + (t.customerId === sel ? " active" : "") + '" data-act="chatOpen" data-cid="' + t.customerId + '">' +
        U.avatar(c ? c.name : "GP") +
        '<div style="flex:1;min-width:0;text-align:left"><b>' + esc(c ? c.name : t.customerId) + "</b>" +
        '<span style="display:block;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
        esc(last ? last.text : "No messages yet") + "</span></div>" +
        '<span class="tiny muted">' + (last ? GP.fmtDate(last.at) : "") + "</span></button>";
    }).join("");

    const msgs = active && active.messages.length ? active.messages.map(m =>
      '<div class="msg ' + (m.from === "admin" ? "them" : "me") + '"><div>' + esc(m.text) + "</div>" +
      '<span class="tiny muted" style="display:block;margin-top:4px">' + (m.from === "admin" ? "Global Pilgrim Support" : "You") +
      " · " + GP.fmtDate(m.at, true) + "</span></div>").join("")
      : '<div class="empty">No messages yet. Start the conversation below.</div>';

    return U.head("Live Chat", isAdmin() ? "Customer conversations across all divisions." : "Secure messaging with Global Pilgrim support.",
      '<button class="btn btn-ghost btn-sm" data-act="refresh">↻ Refresh</button>') +
      '<div class="chat-layout">' +
      '<div class="chat-list"><div class="chat-list-head">' + (isAdmin() ? "Conversations" : "Support") + "</div>" + list + "</div>" +
      '<div class="chat-panel">' +
      '<div class="chat-head"><b>' + esc(active ? (GP.customer(active.customerId) || {}).name || "Support" : "Support") + "</b>" +
      '<span class="badge green">Online</span></div>' +
      '<div class="chat-msgs" id="chatMsgs">' + msgs + "</div>" +
      '<form class="chat-input" data-form="chatSend">' +
      '<input class="input" id="chatText" placeholder="Type your message…" autocomplete="off">' +
      '<button class="btn btn-gold btn-sm" type="submit">Send</button></form>' +
      "</div></div>";
  };

  GP.after.chat = function () {
    const box = document.getElementById("chatMsgs");
    if (box) box.scrollTop = box.scrollHeight;
  };

  GP.actions.chatOpen = function (el) {
    GP._chatSel = el.dataset.cid;
    GP.render();
  };

  GP.actions["form:chatSend"] = function (f) {
    const st = S();
    const text = f.querySelector("#chatText").value.trim();
    if (!text) return;
    const cid = isAdmin() ? (GP._chatSel || (st.chats[0] || {}).customerId) : GP.session.id;
    if (!cid) throw new Error("No conversation selected.");
    let thread = st.chats.find(c => c.customerId === cid);
    if (!thread) {
      thread = { id: GP.uid("CHT"), customerId: cid, updatedAt: GP.now(), messages: [] };
      st.chats.push(thread);
    }
    thread.messages.push({ from: isAdmin() ? "admin" : "customer", text, at: GP.now() });
    thread.updatedAt = GP.now();
    if (!isAdmin()) {
      GP.notify("New customer message", (GP.customer(cid) || {}).name + ": " + text.slice(0, 80));
    }
    GP.audit(GP.session.id, "CHAT_MESSAGE", "Message sent to " + cid);
    GP.save(true);
    GP.render();
  };
})();
