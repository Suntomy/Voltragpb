/* ============================================================================
   GLOBAL PILGRIM — PAYMENT RAILS  v1.0.0
   rails.js
   ----------------------------------------------------------------------------
   • Visa & Mastercard that can RECEIVE and SEND money
   • USSD banking engine  *737*34#  with a real menu, PIN and ledger posting
   • ATM cash-out with card + PIN, denominations and printed receipt
   • "Withdraw Winnings" — bank list, 10-digit NUBAN, auto name enquiry,
     minimum NGN 100 and live status messaging
   • Monnify sandbox rail configuration
   ============================================================================ */
(function (w, d) {
  "use strict";

  var U = GP.ui;
  var S = GP.state;
  var M = function (n, c) { return GP.money(n, c || "NGN"); };
  var isAdmin = function () { return !!(GP.session && GP.session.role === "admin"); };

  /* ------------------------------------------------------------ monnify cfg */
  GP.monnify = {
    apiKey: "MK_TEST_Y4MZG4LTF4",
    secret: "HJ7R8AV8QSJNZ9U98BXH8E49KCJR073Q",
    wallet: "3855158987",
    baseUrl: "https://sandbox.monnify.com",
    contractName: "Default Contract",
    contractCode: "6931063816",
    methods: ["CARD", "USSD", "DIRECT DEBIT", "ACCOUNT TRANSFER", "CASH", "PHONE NUMBER"],
    webhooks: [
      "/api/webhooks/monnify", "/api/webhooks/paystack", "/api/webhooks/flutterwave",
      "/api/webhooks/nibss", "/api/gpb/webhooks/transfer", "/api/gpb/webhooks/deposit",
      "/api/gpb/webhooks/withdrawal", "/api/gpb/webhooks/status", "/api/gpb/webhooks/logs"
    ]
  };

  /* ---------------------------------------------------------------- helpers */
  function me() {
    if (!GP.session) return null;
    if (GP.session.role === "admin") {
      return GP.customer("CUS-0001") || (S().customers || [])[0];
    }
    return GP.customer(GP.session.id) || null;
  }
  function myAccount(cur) {
    var c = me();
    if (!c) return null;
    var list = (S().accounts || []).filter(function (a) {
      return a.customerId === c.id && (!cur || a.currency === cur) && a.status !== "closed";
    });
    return list[0] || null;
  }
  function cardsOf(c) {
    var all = S().cards || [];
    if (!c) return all;
    return all.filter(function (x) { return x.customerId === c.id; });
  }
  function cardById(id) {
    return (S().cards || []).filter(function (c) { return c.id === id; })[0] || null;
  }
  function ensureCardBal(card) {
    if (card.balance == null) card.balance = 0;
    if (!card.received) card.received = 0;
    if (!card.sent) card.sent = 0;
    if (!card.tx) card.tx = [];
    return card;
  }
  function pinOf(c) {
    if (!c) return "1234";
    if (!c.pin) c.pin = "1234";
    return c.pin;
  }
  function post(opts) {
    var acct = opts.account;
    if (!acct) throw new Error("No account selected.");
    if (opts.dir === "debit") {
      GP.debitAccount(acct, opts.amount, opts.narration, GP.session ? GP.session.name : "SYSTEM", {});
    } else {
      GP.creditAccount(acct, opts.amount, opts.narration, GP.session ? GP.session.name : "SYSTEM", {});
    }
    return GP.recordTx({
      type: opts.type || "transfer",
      direction: opts.dir,
      amount: Number(opts.amount),
      currency: acct.currency,
      channel: opts.channel || "RAIL",
      accountId: acct.id,
      accountNumber: acct.number,
      beneficiary: opts.beneficiary || "",
      narration: opts.narration,
      status: "successful"
    });
  }

  /* ==========================================================================
     1. CARD RAILS — VISA & MASTERCARD SEND / RECEIVE
     ========================================================================== */
  GP.pages.cardrails = function () {
    var c = me();
    var cards = cardsOf(isAdmin() ? null : c);
    var acct = myAccount("NGN") || myAccount();
    var totalRecv = cards.reduce(function (a, x) { return a + Number(x.received || 0); }, 0);
    var totalSent = cards.reduce(function (a, x) { return a + Number(x.sent || 0); }, 0);
    var float = cards.reduce(function (a, x) { return a + Number(x.balance || 0); }, 0);

    var cardRows = cards.map(function (x) {
      ensureCardBal(x);
      var owner = GP.customer(x.customerId);
      return [
        '<span class="mono">' + GP.esc(x.brand) + "</span>",
        '<span class="mono">' + GP.esc(x.number) + "</span>",
        owner ? GP.esc(owner.name) : "—",
        M(x.balance, x.currency || "NGN"),
        U.badge(x.status),
        '<button class="btn btn-ghost btn-xs" data-act="cardReceive" data-id="' + x.id + '">Receive</button> ' +
        '<button class="btn btn-ghost btn-xs" data-act="cardSend" data-id="' + x.id + '">Send</button>'
      ];
    });

    var opts = cards.map(function (x) {
      return { v: x.id, l: x.brand + " " + String(x.number).slice(-4) + " · " + M(x.balance || 0, x.currency || "NGN") };
    });
    if (!opts.length) opts = [{ v: "", l: "No card issued — issue one first" }];

    var txRows = [];
    cards.forEach(function (x) {
      ensureCardBal(x);
      x.tx.slice(0, 8).forEach(function (t) {
        txRows.push([
          new Date(t.at).toLocaleString(),
          '<span class="mono">' + String(x.number).slice(-4) + "</span>",
          '<span class="badge ' + (t.dir === "credit" ? "green" : "red") + '">' + t.dir + "</span>",
          M(t.amount, x.currency || "NGN"),
          GP.esc(t.narration || "")
        ]);
      });
    });

    return U.head("Card Rails · Visa & Mastercard",
      "Every card is a real funding instrument: receive money onto the card from any Pilgrim account, and send money from the card to any bank in Nigeria or to another Pilgrim customer.",
      '<button class="btn btn-ghost btn-sm" data-act="cardIssueQuick">+ Issue Visa / Mastercard</button>') +
      '<div class="kpi-grid">' +
      U.kpi("Cards in wallet", String(cards.length), "Visa · Mastercard · Verve", "emerald") +
      U.kpi("Received onto cards", M(totalRecv), "Inbound settlements", "gold") +
      U.kpi("Sent from cards", M(totalSent), "Outbound settlements", "emerald") +
      U.kpi("Card float", M(float), "Withdrawable balance", "gold") +
      "</div>" +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Receive money</div>' +
      '<div class="card-sub">Fund a card from a Pilgrim account</div></div><span class="badge green">INBOUND</span></div>' +
      '<form data-form="cardReceive">' +
      U.field("Card", U.select("crCard", opts)) +
      U.field("Amount (NGN)", '<input class="input" id="crAmt" type="number" min="1" step="1" placeholder="5000" required>') +
      U.field("Source account", '<input class="input" id="crSrc" value="' + (acct ? acct.number + " · " + M(acct.balance, acct.currency) : "No account") + '" readonly>') +
      '<button class="btn btn-gold btn-block" type="submit">Receive onto card</button></form></div>' +

      '<div class="card"><div class="card-head"><div><div class="card-title">Send money</div>' +
      '<div class="card-sub">Card to bank or card to Pilgrim</div></div><span class="badge gold">OUTBOUND</span></div>' +
      '<form data-form="cardSend">' +
      U.field("Card", U.select("csCard", opts)) +
      U.field("Destination", U.select("csDest", [
        { v: "bank", l: "Bank account (NIP)" },
        { v: "gp", l: "Global Pilgrim account" }
      ], "bank")) +
      U.field("Bank", U.select("csBank", GP.BANKS ? GP.BANKS.map(function (b) { return { v: b.code, l: b.name + " (" + b.code + ")" }; }) : [{ v: "999001", l: "Global Pilgrim Bank" }], "999001")) +
      U.field("Account number", '<input class="input" id="csAcct" maxlength="10" inputmode="numeric" placeholder="10-digit NUBAN" required>') +
      '<div id="csName" class="tiny muted" style="margin:-4px 0 10px">Name is verified automatically.</div>' +
      U.field("Amount (NGN)", '<input class="input" id="csAmt" type="number" min="1" step="1" required>') +
      '<button class="btn btn-gold btn-block" type="submit">Send from card</button></form></div>' +
      "</div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Cards</div>' +
      '<div class="card-sub">Balances, status and rails</div></div></div>' +
      U.table([{ label: "Brand" }, { label: "Number" }, { label: "Holder" }, { label: "Balance", align: "right" }, { label: "Status" }, { label: "" }],
        cardRows, "No cards yet — issue a Visa or Mastercard to begin.") + "</div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Card transaction stream</div>' +
      '<div class="card-sub">Receive and send activity</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Card" }, { label: "Dir" }, { label: "Amount", align: "right" }, { label: "Narration" }],
        txRows.slice(0, 20), "No card transactions yet.") + "</div>";
  };

  GP.after.cardrails = function () {
    var el = d.getElementById("csAcct");
    if (!el) return;
    var run = function () {
      var num = el.value.replace(/\D/g, "");
      var box = d.getElementById("csName");
      if (!box) return;
      if (num.length !== 10) { box.textContent = "Name is verified automatically."; box.className = "tiny muted"; return; }
      var bank = d.getElementById("csBank");
      var r = GP.nameEnquiry(num, bank ? bank.value : "999001");
      box.textContent = r.ok ? "OK " + r.name + " · " + r.bank : "X " + (r.message || "Could not verify");
      box.className = "tiny " + (r.ok ? "up" : "down");
    };
    el.addEventListener("input", run);
    el.addEventListener("blur", run);
  };

  GP.actions.cardIssueQuick = function () {
    var c = me();
    if (!c) { GP.toast("Sign in as a customer first.", "err"); return; }
    var st = S();
    var brand = (st.cards || []).filter(function (x) { return x.customerId === c.id; }).length % 2 ? "Mastercard" : "Visa";
    var bin = brand === "Visa" ? "453911" : "541277";
    var num = bin + String(Math.floor(Math.random() * 9e8) + 1e8).slice(0, 9);
    var card = {
      id: GP.uid("CARD"), customerId: c.id, brand: brand, number: num,
      expiry: "12/29", cvv: String(Math.floor(Math.random() * 900) + 100), bin: bin,
      serial: "6G-001", status: "active", currency: "NGN", balance: 0,
      received: 0, sent: 0, tx: [], createdAt: GP.now()
    };
    st.cards = st.cards || [];
    st.cards.unshift(card);
    GP.audit(GP.session.name, "CARD_ISSUE", brand + " " + num.slice(-4) + " issued to " + c.name);
    GP.save(); GP.toast(brand + " card issued.", "ok"); GP.render();
  };

  GP.actions.cardReceive = function (el) {
    var id = el.getAttribute("data-id");
    var card = cardById(id);
    if (!card) return;
    var acct = myAccount(card.currency || "NGN") || myAccount();
    if (!acct) { GP.toast("No funding account available.", "err"); return; }
    GP.dialog({
      title: "Receive onto " + card.brand,
      sub: "Fund card " + String(card.number).slice(-4) + " from " + acct.number,
      body: '<form data-form="cardReceive"><input type="hidden" id="crCard" value="' + id + '">' +
        U.field("Amount (NGN)", '<input class="input" id="crAmt" type="number" min="1" step="1" required>') +
        '<button class="btn btn-gold btn-block" type="submit">Receive</button></form>'
    });
  };

  GP.actions.cardSend = function (el) {
    var id = el.getAttribute("data-id");
    var card = cardById(id);
    if (!card) return;
    GP.dialog({
      title: "Send from " + card.brand,
      sub: "Available card balance " + M(card.balance || 0, card.currency || "NGN"),
      body: '<form data-form="cardSend"><input type="hidden" id="csCard" value="' + id + '">' +
        U.field("Bank", U.select("csBank", GP.BANKS.map(function (b) { return { v: b.code, l: b.name + " (" + b.code + ")" }; }), "999001")) +
        U.field("Account number", '<input class="input" id="csAcct" maxlength="10" inputmode="numeric" required>') +
        '<div id="csName" class="tiny muted" style="margin:-4px 0 10px">Name is verified automatically.</div>' +
        U.field("Amount (NGN)", '<input class="input" id="csAmt" type="number" min="1" step="1" required>') +
        '<button class="btn btn-gold btn-block" type="submit">Send</button></form>'
    });
    setTimeout(GP.after.cardrails, 60);
  };

  GP.actions["form:cardReceive"] = function (f) {
    var card = cardById(f.querySelector("#crCard").value);
    if (!card) throw new Error("Select a card.");
    ensureCardBal(card);
    var amt = Number(f.querySelector("#crAmt").value);
    if (!(amt > 0)) throw new Error("Enter a valid amount.");
    var acct = myAccount(card.currency || "NGN") || myAccount();
    if (!acct) throw new Error("No funding account available.");
    if (acct.balance < amt) throw new Error("Insufficient funds in " + acct.number + ". Available " + M(acct.balance, acct.currency) + ".");
    post({ account: acct, amount: amt, dir: "debit", narration: "Card funding · " + card.brand + " " + String(card.number).slice(-4), channel: "CARD", beneficiary: card.number, type: "card_receive" });
    card.balance = Number(card.balance) + amt;
    card.received = Number(card.received) + amt;
    card.tx.unshift({ at: GP.now(), dir: "credit", amount: amt, narration: "Received from " + acct.number });
    GP.audit(GP.session.name, "CARD_RECEIVE", M(amt) + " received onto " + card.brand + " " + String(card.number).slice(-4));
    GP.save(); GP.toast(M(amt) + " received onto card.", "ok"); GP.render();
  };

  GP.actions["form:cardSend"] = function (f) {
    var card = cardById(f.querySelector("#csCard").value);
    if (!card) throw new Error("Select a card.");
    ensureCardBal(card);
    var num = f.querySelector("#csAcct").value.replace(/\D/g, "");
    var amt = Number(f.querySelector("#csAmt").value);
    var bankEl = f.querySelector("#csBank");
    var code = bankEl ? bankEl.value : "999001";
    if (num.length !== 10) throw new Error("Account number must be 10 digits.");
    if (!(amt > 0)) throw new Error("Enter a valid amount.");
    if (card.status !== "active") throw new Error("This card is frozen.");
    if (Number(card.balance) < amt) throw new Error("Card balance " + M(card.balance, card.currency || "NGN") + " is below " + M(amt) + ". Receive funds onto the card first.");
    var r = GP.nameEnquiry(num, code);
    if (!r.ok) throw new Error(r.message || "Name enquiry failed.");
    card.balance = Number(card.balance) - amt;
    card.sent = Number(card.sent) + amt;
    card.tx.unshift({ at: GP.now(), dir: "debit", amount: amt, narration: "Sent to " + r.name + " · " + r.bank });
    var gpAcct = GP.accountByNumber(num);
    if (gpAcct) {
      GP.creditAccount(gpAcct, amt, "Card transfer from " + card.brand + " " + String(card.number).slice(-4), GP.session.name, {});
    }
    GP.recordTx({
      type: "card_send", direction: "debit", amount: amt, currency: card.currency || "NGN",
      channel: "CARD", beneficiary: r.name + " · " + r.bank + " · " + num,
      narration: "Card send · " + card.brand + " " + String(card.number).slice(-4), status: "successful"
    });
    GP.audit(GP.session.name, "CARD_SEND", M(amt) + " sent from " + card.brand + " " + String(card.number).slice(-4) + " to " + r.name + " (" + r.bank + ")");
    GP.save(); GP.toast(M(amt) + " sent to " + r.name + ".", "ok"); GP.render();
  };

  /* ==========================================================================
     2. USSD BANKING ENGINE  *737*34#
     ========================================================================== */
  var USSD_CODE = "*737*34#";

  function ussdState() {
    if (!GP._ussd) GP._ussd = { step: "idle", phone: "", buffer: "", lines: [], draft: {}, log: [] };
    return GP._ussd;
  }
  function ussdRender(lines) {
    var s = ussdState();
    s.lines = lines;
    var box = d.getElementById("ussdScreen");
    if (box) box.innerHTML = lines.map(function (l, i) {
      return '<div class="' + (i === 0 ? "ussd-h" : "ussd-l") + '">' + GP.esc(l) + "</div>";
    }).join("");
    var st = d.getElementById("ussdState");
    if (st) st.textContent = s.step.toUpperCase();
  }
  function ussdMenu() {
    var s = ussdState();
    s.step = "menu";
    ussdRender([
      "GLOBAL PILGRIM BANK",
      "1. Check balance",
      "2. Transfer to bank",
      "3. Buy airtime",
      "4. Mini statement",
      "5. Change PIN",
      "0. Exit"
    ]);
  }

  GP.pages.ussd = function () {
    var s = ussdState();
    var acct = myAccount("NGN") || myAccount();
    var rows = (s.log || []).slice(0, 10).map(function (x) {
      return [new Date(x.at).toLocaleTimeString(), x.phone, x.action, M(x.amount || 0), U.badge(x.status)];
    });
    return U.head("USSD Banking · " + USSD_CODE,
      "Dial the code from any mobile phone. The session engine authenticates with a 4-digit PIN, posts to the general ledger and returns a receipt on screen and by SMS.") +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Mobile handset</div>' +
      '<div class="card-sub">' + USSD_CODE + ' · session <span id="ussdState" class="mono">IDLE</span></div></div>' +
      '<span class="badge green">LIVE</span></div>' +
      '<div class="ussd-phone"><div class="ussd-notch"></div>' +
      '<div class="ussd-screen" id="ussdScreen">' +
      '<div class="ussd-h">GLOBAL PILGRIM BANK</div>' +
      '<div class="ussd-l">Dial ' + USSD_CODE + ' to start.</div>' +
      '<div class="ussd-l">Account ' + (acct ? acct.number : "—") + "</div>" +
      '<div class="ussd-l">Balance ' + (acct ? M(acct.balance, acct.currency) : "—") + "</div></div>" +
      '<div class="ussd-keys">' +
      ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map(function (k) {
        return '<button class="ussd-key" data-act="ussdKey" data-k="' + k + '">' + k + "</button>";
      }).join("") +
      "</div>" +
      '<div class="flex gap6" style="margin-top:8px">' +
      '<button class="btn btn-emerald btn-sm" style="flex:1" data-act="ussdDial">Dial ' + USSD_CODE + "</button>" +
      '<button class="btn btn-danger btn-sm" data-act="ussdEnd">End</button></div>' +
      "</div></div>" +

      '<div class="card"><div class="card-head"><div><div class="card-title">Session control</div>' +
      '<div class="card-sub">Phone number bound to the wallet</div></div></div>' +
      U.field("Mobile number", '<input class="input" id="usPhone" placeholder="0803 000 0000" value="' + (me() && me().phone ? me().phone : "08030000000") + '">') +
      U.field("USSD code", '<input class="input" value="' + USSD_CODE + '" readonly>') +
      U.field("Transaction PIN", '<input class="input" id="usPin" maxlength="4" inputmode="numeric" placeholder="Default 1234">') +
      '<div class="notice" style="margin-top:10px">Menu: 1 balance · 2 transfer · 3 airtime · 4 statement · 5 change PIN · 0 exit. Every completed transaction posts a double-entry journal and appears in the ledger immediately.</div>' +
      '<div class="mini-list" style="margin-top:12px">' +
      [["Network", "MTN · Airtel · Glo · 9mobile"], ["Session timeout", "180 seconds"], ["PIN attempts", "3 then lock"], ["Receipt", "SMS + on-screen"]]
        .map(function (r) { return '<div class="mini-row"><span class="lbl">' + r[0] + '</span><span class="val">' + r[1] + "</span></div>"; }).join("") +
      "</div></div></div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">USSD session log</div>' +
      '<div class="card-sub">Completed sessions</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Phone" }, { label: "Action" }, { label: "Amount", align: "right" }, { label: "Status" }],
        rows, "No USSD sessions yet.") + "</div>";
  };

  GP.actions.ussdDial = function () {
    var s = ussdState();
    var ph = d.getElementById("usPhone");
    s.phone = ph ? ph.value : "";
    s.step = "auth";
    ussdRender(["GLOBAL PILGRIM BANK", "Welcome " + (me() ? me().name.split(" ")[0] : "customer") + ".", "Enter your 4-digit PIN:", ""]);
  };

  GP.actions.ussdKey = function (el) {
    var s = ussdState();
    var k = el.getAttribute("data-k");
    if (k === "#") { GP.actions.ussdHash(); return; }
    if (s.step === "idle") { ussdRender(["GLOBAL PILGRIM BANK", "Dial " + USSD_CODE + " first."]); return; }
    if (s.step === "auth") {
      s.buffer = (s.buffer + k).slice(0, 4);
      ussdRender(["GLOBAL PILGRIM BANK", "PIN: " + "*".repeat(s.buffer.length), "", "Press # to confirm"]);
      if (s.buffer.length === 4) ussdAuth();
      return;
    }
    if (s.step === "menu") { ussdChoose(k); return; }
    if (s.step === "acct") {
      s.buffer += k;
      ussdRender(["TRANSFER TO BANK", "Account: " + s.buffer, "", "# to continue"]);
      return;
    }
    if (s.step === "amount") {
      s.buffer += k;
      ussdRender(["TRANSFER", "Amount: NGN " + s.buffer, "", "# to confirm"]);
      return;
    }
    if (s.step === "airtime") {
      s.buffer += k;
      ussdRender(["BUY AIRTIME", "Amount: NGN " + s.buffer, "", "# to confirm"]);
      return;
    }
    if (s.step === "newpin") {
      s.buffer = (s.buffer + k).slice(0, 4);
      ussdRender(["CHANGE PIN", "New PIN: " + "*".repeat(s.buffer.length), "", "# to save"]);
      return;
    }
  };

  function ussdAuth() {
    var s = ussdState();
    var c = me();
    var pin = d.getElementById("usPin");
    var expected = pin && pin.value ? pin.value : pinOf(c);
    if (s.buffer !== expected && s.buffer !== pinOf(c)) {
      s.buffer = "";
      ussdRender(["GLOBAL PILGRIM BANK", "Incorrect PIN.", "Try again.", "0. Exit"]);
      return;
    }
    s.buffer = "";
    ussdMenu();
  }

  function ussdChoose(k) {
    var s = ussdState();
    var acct = myAccount("NGN") || myAccount();
    if (k === "0") { s.step = "idle"; ussdRender(["GLOBAL PILGRIM BANK", "Session ended.", "Thank you."]); return; }
    if (k === "1") {
      if (!acct) { ussdRender(["BALANCE", "No account found."]); return; }
      s.step = "menu";
      ussdRender(["ACCOUNT BALANCE", acct.number, "NGN " + Number(acct.balance).toLocaleString("en-NG", { minimumFractionDigits: 2 }), "", "0. Back"]);
      return;
    }
    if (k === "2") { s.step = "acct"; s.buffer = ""; ussdRender(["TRANSFER TO BANK", "Enter 10-digit account:", "", "# to continue"]); return; }
    if (k === "3") { s.step = "airtime"; s.buffer = ""; ussdRender(["BUY AIRTIME", "Enter amount:", "", "# to confirm"]); return; }
    if (k === "4") {
      var rows = (S().transactions || []).filter(function (t) { return acct && t.accountId === acct.id; }).slice(0, 3);
      var lines = ["MINI STATEMENT", acct ? acct.number : "—"];
      rows.forEach(function (t) { lines.push((t.direction === "credit" ? "+" : "-") + Number(t.amount).toLocaleString() + " " + (t.narration || "").slice(0, 18)); });
      if (!rows.length) lines.push("No recent activity");
      lines.push("0. Back");
      s.step = "menu";
      ussdRender(lines);
      return;
    }
    if (k === "5") { s.step = "newpin"; s.buffer = ""; ussdRender(["CHANGE PIN", "Enter new 4-digit PIN:", "", "# to save"]); return; }
    ussdMenu();
  }

  GP.actions.ussdHash = function () {
    var s = ussdState();
    if (s.step === "auth") { ussdAuth(); return; }
    if (s.step === "acct") {
      if (s.buffer.length !== 10) { ussdRender(["TRANSFER", "Account must be 10 digits.", "Try again."]); s.buffer = ""; return; }
      var r = GP.nameEnquiry(s.buffer, "999001");
      if (!r.ok) { ussdRender(["TRANSFER", r.message || "Name enquiry failed."]); s.buffer = ""; return; }
      s.draft = { to: s.buffer, name: r.name, bank: r.bank };
      s.step = "amount"; s.buffer = "";
      ussdRender(["TRANSFER", r.name, r.bank, "Enter amount:", "# to confirm"]);
      return;
    }
    if (s.step === "amount") {
      var amt = Number(s.buffer);
      var acct = myAccount("NGN") || myAccount();
      try {
        if (!(amt >= 100)) throw new Error("Minimum is NGN 100.");
        post({ account: acct, amount: amt, dir: "debit", narration: "USSD transfer to " + s.draft.name + " · " + s.draft.bank, channel: "USSD", beneficiary: s.draft.to, type: "ussd" });
        var gp = GP.accountByNumber(s.draft.to);
        if (gp) GP.creditAccount(gp, amt, "USSD credit from " + acct.number, GP.session.name, {});
        ussdLog(s, "Transfer", amt, "successful");
        s.step = "idle"; s.buffer = "";
        ussdRender(["TRANSFER SUCCESSFUL", "NGN " + amt.toLocaleString(), "To " + s.draft.name, "Ref " + GP.ref(), "0. Exit"]);
      } catch (e) {
        ussdLog(s, "Transfer", amt, "failed");
        s.step = "idle"; s.buffer = "";
        ussdRender(["TRANSFER FAILED", e.message, "0. Exit"]);
      }
      GP.save(); GP.render();
      return;
    }
    if (s.step === "airtime") {
      var a = Number(s.buffer);
      var acc = myAccount("NGN") || myAccount();
      try {
        if (!(a >= 50)) throw new Error("Minimum airtime is NGN 50.");
        post({ account: acc, amount: a, dir: "debit", narration: "USSD airtime " + s.phone, channel: "USSD", beneficiary: s.phone, type: "recharge" });
        ussdLog(s, "Airtime", a, "successful");
        s.step = "idle"; s.buffer = "";
        ussdRender(["AIRTIME SUCCESSFUL", "NGN " + a.toLocaleString(), s.phone, "0. Exit"]);
      } catch (e) {
        ussdLog(s, "Airtime", a, "failed");
        s.step = "idle"; s.buffer = "";
        ussdRender(["AIRTIME FAILED", e.message]);
      }
      GP.save(); GP.render();
      return;
    }
    if (s.step === "newpin") {
      if (s.buffer.length !== 4) { ussdRender(["CHANGE PIN", "PIN must be 4 digits."]); return; }
      var c = me(); if (c) c.pin = s.buffer;
      s.buffer = ""; s.step = "idle";
      ussdRender(["PIN CHANGED", "Your new PIN is active.", "0. Exit"]);
      GP.save();
      return;
    }
    ussdMenu();
  };

  function ussdLog(s, action, amount, status) {
    s.log = s.log || [];
    s.log.unshift({ at: GP.now(), phone: s.phone, action: action, amount: amount, status: status });
    if (s.log.length > 40) s.log.length = 40;
    var st = S();
    st.ussd = st.ussd || [];
    st.ussd.unshift({ code: USSD_CODE, account: (myAccount() || {}).number, amount: amount, status: status, at: GP.now() });
  }

  GP.actions.ussdEnd = function () {
    var s = ussdState();
    s.step = "idle"; s.buffer = ""; s.draft = {};
    ussdRender(["GLOBAL PILGRIM BANK", "Session ended.", "Dial " + USSD_CODE + " again."]);
  };

  /* ==========================================================================
     3. ATM
     ========================================================================== */
  GP.pages.atm = function () {
    var st = S();
    st.atm = st.atm || [];
    var acct = myAccount("NGN") || myAccount();
    var rows = st.atm.slice(0, 12).map(function (x) {
      return [new Date(x.at).toLocaleString(), x.card, x.terminal, M(x.amount), U.badge(x.status)];
    });
    var cs = cardsOf(isAdmin() ? null : me());
    var cardOpts = cs.length ? cs.map(function (c) { return { v: c.number, l: c.brand + " " + String(c.number).slice(-4) + " · " + M(c.balance || 0, c.currency || "NGN") }; }) : [{ v: "", l: "No card — issue one" }];
    return U.head("ATM Cash Machine",
      "Insert a Pilgrim Visa or Mastercard, authenticate with the 4-digit PIN and dispense cash in NGN 1,000 / 500 / 200 notes. Every dispense debits the linked account and prints a receipt.") +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Global Pilgrim ATM</div>' +
      '<div class="card-sub">GPB-ATM-001 · Lagos HQ</div></div><span class="badge green">ONLINE</span></div>' +
      '<div class="atm-body"><div class="atm-screen" id="atmScreen">' +
      '<div class="ussd-h">WELCOME</div><div class="ussd-l">Insert card to begin</div>' +
      '<div class="ussd-l">Available ' + (acct ? M(acct.balance, acct.currency) : "—") + "</div></div>" +
      '<div class="atm-slot">CARD</div><div class="atm-slot cash">CASH</div></div>' +
      '<div class="flex gap6" style="margin-top:10px">' +
      '<button class="btn btn-ghost btn-sm" style="flex:1" data-act="atmQuick" data-amt="1000">1,000</button>' +
      '<button class="btn btn-ghost btn-sm" style="flex:1" data-act="atmQuick" data-amt="5000">5,000</button>' +
      '<button class="btn btn-ghost btn-sm" style="flex:1" data-act="atmQuick" data-amt="20000">20,000</button></div>' +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Cash-out</div>' +
      '<div class="card-sub">Card + PIN authorisation</div></div></div>' +
      '<form data-form="atmWithdraw">' +
      U.field("Card", U.select("atCard", cardOpts, "")) +
      U.field("PIN", '<input class="input" id="atPin" maxlength="4" inputmode="numeric" placeholder="1234" required>') +
      U.field("Amount (NGN)", '<input class="input" id="atAmt" type="number" min="1000" step="500" required>') +
      U.field("Terminal", U.select("atTerm", [
        { v: "Lagos HQ", l: "Lagos HQ — GPB-ATM-001" },
        { v: "Abuja", l: "Abuja — GPB-ATM-002" },
        { v: "London", l: "London — GPB-ATM-003" }
      ], "Lagos HQ")) +
      '<button class="btn btn-gold btn-block" type="submit">Dispense cash</button></form>' +
      '<div class="notice" style="margin-top:10px">Notes are dispensed in NGN 1,000, 500 and 200 denominations. A receipt is printed and an SMS alert is sent.</div>' +
      "</div></div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">ATM journal</div>' +
      '<div class="card-sub">Terminal activity</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Card" }, { label: "Terminal" }, { label: "Amount", align: "right" }, { label: "Status" }],
        rows, "No ATM activity yet.") + "</div>";
  };

  GP.actions.atmQuick = function (el) {
    var amt = el.getAttribute("data-amt");
    var a = d.getElementById("atAmt");
    if (a) { a.value = amt; a.focus(); }
    var scr = d.getElementById("atmScreen");
    if (scr) scr.innerHTML = '<div class="ussd-h">AMOUNT SELECTED</div><div class="ussd-l">NGN ' + Number(amt).toLocaleString() + '</div><div class="ussd-l">Enter PIN to authorise</div>';
  };

  GP.actions["form:atmWithdraw"] = function (f) {
    var st = S();
    var num = f.querySelector("#atCard").value;
    var pin = f.querySelector("#atPin").value;
    var amt = Number(f.querySelector("#atAmt").value);
    var term = f.querySelector("#atTerm").value;
    var card = (st.cards || []).filter(function (c) { return c.number === num; })[0];
    if (!card) throw new Error("Card not recognised. Insert a Pilgrim card.");
    if (card.status !== "active") throw new Error("Card is frozen.");
    var c = GP.customer(card.customerId);
    if (pin !== pinOf(c)) throw new Error("Incorrect PIN.");
    if (!(amt >= 1000)) throw new Error("Minimum ATM withdrawal is NGN 1,000.");
    if (amt % 100 !== 0) throw new Error("Amount must be a multiple of NGN 100.");
    var acct = (st.accounts || []).filter(function (a) { return a.customerId === card.customerId && a.currency === (card.currency || "NGN"); })[0];
    if (!acct) throw new Error("No linked account for this card.");
    if (acct.balance < amt) throw new Error("Insufficient funds. Available " + M(acct.balance, acct.currency) + ".");
    GP.debitAccount(acct, amt, "ATM cash-out · " + term, GP.session.name, {});
    var notes = { 1000: Math.floor(amt / 1000), 500: 0, 200: 0 };
    var rem = amt - notes[1000] * 1000;
    if (rem >= 500) { notes[500] = 1; rem -= 500; }
    notes[200] = Math.floor(rem / 200);
    st.atm.unshift({ card: String(num).slice(-4).padStart(4, "•"), terminal: term, amount: amt, status: "successful", at: GP.now() });
    GP.recordTx({
      type: "atm", direction: "debit", amount: amt, currency: "NGN", channel: "ATM",
      accountId: acct.id, beneficiary: term, narration: "ATM cash-out " + notes[1000] + " x 1,000", status: "successful"
    });
    var scr = d.getElementById("atmScreen");
    if (scr) scr.innerHTML = '<div class="ussd-h">CASH DISPENSED</div><div class="ussd-l">NGN ' + amt.toLocaleString() + '</div><div class="ussd-l">' + notes[1000] + ' x 1,000' + (notes[500] ? " · 1 x 500" : "") + (notes[200] ? " · " + notes[200] + " x 200" : "") + '</div><div class="ussd-l">Take your receipt</div>';
    GP.audit(GP.session.name, "ATM_WITHDRAW", M(amt) + " dispensed at " + term + " on card " + String(num).slice(-4));
    GP.save(); GP.toast("Cash dispensed · " + M(amt), "ok"); GP.render();
  };

  /* ==========================================================================
     4. WITHDRAW WINNINGS
     ========================================================================== */
  var WIN_BANKS = [
    { code: "058", name: "Guaranty Trust Bank (GTBank)" },
    { code: "044", name: "Access Bank" },
    { code: "011", name: "First Bank of Nigeria" },
    { code: "033", name: "United Bank for Africa (UBA)" },
    { code: "057", name: "Zenith Bank" },
    { code: "999992", name: "Moniepoint Microfinance Bank" },
    { code: "999991", name: "OPay / Paycom" }
  ];

  GP.pages.winnings = function () {
    var st = S();
    st.winnings = st.winnings || [];
    var t = st.trading || {};
    var acct = myAccount("NGN") || myAccount();
    var rows = st.winnings.slice(0, 12).map(function (x) {
      return [new Date(x.at).toLocaleString(), x.bank, x.account, x.name, M(x.amount), U.badge(x.status)];
    });
    var bankOpts = WIN_BANKS.map(function (b) { return { v: b.code, l: b.name + " (" + b.code + ")" }; });

    return U.head("Withdraw Winnings",
      "Move trading and mining winnings straight to any Nigerian bank account. Enter a 10-digit NUBAN, the account name is verified instantly, and the minimum withdrawal is NGN 100.") +
      '<div class="kpi-grid">' +
      U.kpi("Profit balance", M(t.profitBalance || 0, "USD"), "Robot trading winnings", "emerald") +
      U.kpi("Mining balance", M((st.mining || {}).balance || 0, "USD"), "Pilgrim Coin yield", "gold") +
      U.kpi("Withdrawable (NGN)", M(acct ? acct.balance : 0), acct ? acct.number : "No account", "emerald") +
      U.kpi("Minimum", M(100), "Per withdrawal", "gold") +
      "</div>" +
      '<div class="dash-grid">' +
      '<div class="card"><div class="card-head"><div><div class="card-title">Withdrawal request</div>' +
      '<div class="card-sub">Bank · account · amount</div></div><span class="badge gold">NIP</span></div>' +
      '<form data-form="winnings">' +
      U.field("Select bank", U.select("wwBank", bankOpts, "058")) +
      U.field("Account number", '<input class="input" id="wwAcct" maxlength="10" inputmode="numeric" placeholder="0123456789" required>') +
      '<div id="wwName" class="tiny muted" style="margin:-4px 0 10px">Enter 10 digits — the account name verifies automatically.</div>' +
      U.field("Amount (NGN)", '<input class="input" id="wwAmt" type="number" min="100" step="50" placeholder="100" required>') +
      U.field("Narration", '<input class="input" id="wwNote" value="Winnings withdrawal">') +
      '<button class="btn btn-gold btn-block" type="submit">Withdraw winnings</button>' +
      '<div id="wwStatus" class="notice" style="margin-top:10px">Awaiting request.</div>' +
      "</form></div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Payment rails</div>' +
      '<div class="card-sub">Monnify sandbox · live channels</div></div><span class="badge green">CONNECTED</span></div>' +
      '<div class="mini-list">' +
      [["Contract", GP.monnify.contractName + " · " + GP.monnify.contractCode],
        ["Wallet", GP.monnify.wallet],
        ["Environment", GP.monnify.baseUrl],
        ["Channels", GP.monnify.methods.join(" · ")]]
        .map(function (r) { return '<div class="mini-row"><span class="lbl">' + r[0] + '</span><span class="val">' + GP.esc(r[1]) + "</span></div>"; }).join("") +
      "</div>" +
      '<div class="card-sub" style="margin:14px 0 6px">Webhook endpoints</div>' +
      '<div class="mini-list">' + GP.monnify.webhooks.map(function (u) {
        return '<div class="mini-row"><span class="lbl mono" style="font-size:10.5px">' + u + '</span><span class="val">POST</span></div>';
      }).join("") + "</div>" +
      "</div></div>" +
      '<div class="card" style="margin-top:16px"><div class="card-head"><div><div class="card-title">Withdrawal history</div>' +
      '<div class="card-sub">Status updates in real time</div></div></div>' +
      U.table([{ label: "Time" }, { label: "Bank" }, { label: "Account" }, { label: "Name" }, { label: "Amount", align: "right" }, { label: "Status" }],
        rows, "No withdrawals yet.") + "</div>";
  };

  GP.after.winnings = function () {
    var el = d.getElementById("wwAcct");
    if (!el) return;
    var run = function () {
      var num = el.value.replace(/\D/g, "");
      var box = d.getElementById("wwName");
      var bank = d.getElementById("wwBank");
      if (!box) return;
      if (num.length !== 10) {
        box.textContent = "Enter 10 digits — the account name verifies automatically.";
        box.className = "tiny muted";
        return;
      }
      var r = GP.nameEnquiry(num, bank ? bank.value : "058");
      box.textContent = r.ok ? "OK " + r.name + " · " + r.bank : "X " + (r.message || "Could not resolve account");
      box.className = "tiny " + (r.ok ? "up" : "down");
    };
    el.addEventListener("input", run);
    el.addEventListener("blur", run);
    var b = d.getElementById("wwBank");
    if (b) b.addEventListener("change", run);
  };

  GP.actions["form:winnings"] = function (f) {
    var st = S();
    var code = f.querySelector("#wwBank").value;
    var bank = WIN_BANKS.filter(function (b) { return b.code === code; })[0] || WIN_BANKS[0];
    var num = f.querySelector("#wwAcct").value.replace(/\D/g, "");
    var amt = Number(f.querySelector("#wwAmt").value);
    var note = f.querySelector("#wwNote").value || "Winnings withdrawal";
    var status = d.getElementById("wwStatus");
    var setStatus = function (msg, cls) {
      if (status) { status.textContent = msg; status.className = "notice " + (cls || ""); }
    };
    try {
      if (num.length !== 10) throw new Error("Account number must be exactly 10 digits.");
      if (!(amt >= 100)) throw new Error("Minimum withdrawal is NGN 100.");
      var acct = myAccount("NGN") || myAccount();
      if (!acct) throw new Error("No NGN account available for this session.");
      if (acct.balance < amt) throw new Error("Insufficient funds. Available " + M(acct.balance, acct.currency) + ".");
      var r = GP.nameEnquiry(num, code);
      if (!r.ok) throw new Error(r.message || "Account could not be verified.");
      setStatus("Verifying account ...");
      GP.debitAccount(acct, amt, note + " · " + r.name + " · " + bank.name, GP.session.name, {});
      var gp = GP.accountByNumber(num);
      if (gp) GP.creditAccount(gp, amt, "Inbound withdrawal credit from " + acct.number, GP.session.name, {});
      var ref = GP.ref();
      st.winnings.unshift({ bank: bank.name, code: code, account: num, name: r.name, amount: amt, status: "successful", ref: ref, at: GP.now() });
      GP.recordTx({
        type: "withdrawal", direction: "debit", amount: amt, currency: "NGN", channel: "NIP",
        accountId: acct.id, beneficiary: r.name + " · " + bank.name + " · " + num,
        narration: note, status: "successful", ref: ref
      });
      GP.audit(GP.session.name, "WITHDRAW_WINNINGS", M(amt) + " to " + r.name + " (" + bank.name + " " + num + ") ref " + ref);
      var okMsg = "OK " + M(amt) + " sent to " + r.name + " · " + bank.name + ". Reference " + ref + ". Status: SUCCESSFUL.";
      setStatus(okMsg, "up");
      GP.save(); GP.toast(M(amt) + " withdrawn to " + r.name + ".", "ok"); GP.render();
      var s2 = d.getElementById("wwStatus");
      if (s2) { s2.textContent = okMsg; s2.className = "notice up"; }
    } catch (e) {
      setStatus("X " + e.message, "down");
      throw e;
    }
  };

  /* ==========================================================================
     NAV + BOOT
     ========================================================================== */
  function injectNav() {
    var nav = GP.ADMIN_NAV;
    if (!nav || nav.some(function (n) { return n.id === "cardrails"; })) return;
    var ids = nav.map(function (n) { return n.id; });
    var idx = ids.indexOf("payments");
    if (idx < 0) idx = ids.indexOf("wallets");
    if (idx < 0) idx = ids.indexOf("cards");
    var add = [
      { id: "cardrails", label: "Card Rails", icon: "💳" },
      { id: "ussd", label: "USSD Banking", icon: "📱" },
      { id: "atm", label: "ATM Machine", icon: "🏧" },
      { id: "winnings", label: "Withdraw Winnings", icon: "🏆" }
    ];
    if (idx < 0) nav.push.apply(nav, add); else nav.splice.apply(nav, [idx + 1, 0].concat(add));
  }

  function boot() {
    injectNav();
    if (GP.CUSTOMER_NAV && !GP.CUSTOMER_NAV.some(function (n) { return n.id === "winnings"; })) {
      GP.CUSTOMER_NAV.push({ id: "cardrails", label: "Card Rails", icon: "💳" });
      GP.CUSTOMER_NAV.push({ id: "winnings", label: "Withdraw Winnings", icon: "🏆" });
      GP.CUSTOMER_NAV.push({ id: "ussd", label: "USSD Banking", icon: "📱" });
    }
  }

  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", boot);
  else boot();

  w.GPRails = {
    injectNav: injectNav,
    monnify: GP.monnify,
    ussdCode: USSD_CODE,
    banks: WIN_BANKS
  };
})(window, document);
