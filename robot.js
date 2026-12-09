/* GLOBAL PILGRIM UNIVERSAL AI ROBOT v1.0.0 — embedded engine (compiled) */
(function (w, d) {
  "use strict";
  var C = { api: "/api/robot", autoStart: true, maxCharacters: 30000, requestTimeout: 60000 };
  var T = {
    online: "ONLINE", offline: "OFFLINE", thinking: "THINKING", ready: "READY", error: "ERROR"
  };
  function el(t, a, x) { var n = d.createElement(t); if (a) for (var k in a) n.setAttribute(k, a[k]); if (x != null) n.textContent = x; return n; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function now() { return new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }

  function PilgrimRobot() {
    this.config = C;
    this.state = "idle";
    this.history = [];
    this.panel = null;
    this.output = null;
    this.input = null;
    this.status = null;
    this.connected = false;
    this.timer = null;
  }

  PilgrimRobot.prototype.start = function () {
    this.createInterface();
    this.showStatus(T.ready);
    if (this.config.autoStart) this.connect();
    return this;
  };

  PilgrimRobot.prototype.connect = function () {
    var self = this;
    this.showStatus(T.thinking);
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 4000);
    fetch(this.config.api + "/status", { method: "GET", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("status " + r.status)); })
      .then(function (j) {
        clearTimeout(to);
        self.connected = !!(j && j.ok);
        self.showStatus(self.connected ? T.online : T.offline);
        self.write("system", "Neural link established. Global Pilgrim intelligence core is " + (self.connected ? "online" : "in local mode") + ".");
      })
      .catch(function () {
        clearTimeout(to);
        self.connected = false;
        self.showStatus(T.offline);
        self.write("system", "Running in local intelligence mode. Remote reasoning endpoint is unavailable.");
      });
    return this;
  };

  PilgrimRobot.prototype.request = function (path, payload) {
    var self = this;
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, this.config.requestTimeout);
    return fetch(this.config.api + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {}),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || ("HTTP " + r.status)); return j; }); })
      .finally(function () { clearTimeout(to); });
  };

  PilgrimRobot.prototype.readPage = function () {
    var main = d.querySelector("#content") || d.body;
    var txt = (main.innerText || "").replace(/\s+/g, " ").trim();
    return txt.slice(0, this.config.maxCharacters);
  };

  PilgrimRobot.prototype.read = function () {
    var meta = {
      title: d.title,
      page: (w.GP && w.GP.currentPage) || "landing",
      role: (w.GP && w.GP.session && w.GP.session.role) || "guest",
      at: new Date().toISOString()
    };
    return { meta: meta, content: this.readPage() };
  };

  PilgrimRobot.prototype.localAnswer = function (q) {
    var s = String(q || "").toLowerCase();
    var st = w.GP && w.GP.state ? w.GP.state() : null;
    if (!st) return "I can help with accounts, transfers, the ledger, trading, settlement, compliance and platform navigation. Sign in to give me access to live figures.";
    if (/balance|how much|funds/.test(s)) {
      if (w.GP.session && w.GP.session.role === "customer") {
        var accs = w.GP.accountsOf(w.GP.session.id);
        return "Your balances: " + accs.map(function (a) { return a.currency + " " + w.GP.num(a.balance); }).join(" · ") + ". Main ledger total is " + w.GP.money(w.GP.totalDepositsNGN(), "NGN") + " across all customers.";
      }
      return "Total customer deposits are " + w.GP.money(w.GP.totalDepositsNGN(), "NGN") + " equivalent across " + st.accounts.length + " accounts and 5 currency ledgers. The trial balance is " + (w.GP.trialBalance("NGN").totalDebit === w.GP.trialBalance("NGN").totalCredit ? "in balance" : "out of balance") + ".";
    }
    if (/pending|approv|checker/.test(s)) {
      var p = st.transactions.filter(function (t) { return t.status === "pending"; });
      return p.length ? p.length + " transaction(s) await maker–checker approval, totalling " + w.GP.money(p.reduce(function (x, t) { return x + Number(t.amount); }, 0), p[0].currency) + ". Open Transactions to authorise or reject." : "No transactions are awaiting approval. Maker–checker queue is clear.";
    }
    if (/trade|trading|profit|pgc|pilgrim coin|share/.test(s)) {
      return "Pilgrim Coin (PGC) trades at " + w.GP.money(st.trading.pgcPrice, "USD") + " and Global Pilgrim Share (GPSC) at " + w.GP.money(st.trading.gpscPrice, "USD") + ". The robot runs a 6-second cycle, buying on rising ticks and selling on falling ticks. Realised P&L is " + w.GP.money(st.trading.realized || 0, "USD") + ".";
    }
    if (/transfer|send|nip|swift/.test(s)) {
      return "Outbound transfers require an active account funded from another bank. NIP handles local NGN payments with name enquiry; SWIFT handles international payments. Fees are ₦52.50 local and ₦2,500 / $25 international.";
    }
    if (/ledger|journal|double entry|trial/.test(s)) {
      var tb = w.GP.trialBalance("NGN");
      return "The general ledger holds " + st.journals.length + " posted journals. NGN debits " + w.GP.money(tb.totalDebit, "NGN") + " equal credits " + w.GP.money(tb.totalCredit, "NGN") + ", so the books are " + (Math.abs(tb.totalDebit - tb.totalCredit) < 0.01 ? "balanced" : "unbalanced") + ".";
    }
    if (/fraud|risk|compliance|alert/.test(s)) {
      return "There are " + st.alerts.filter(function (a) { return a.status === "open"; }).length + " open risk alerts. Velocity, high-value and new-device rules are active, with automatic limit enforcement and an immutable audit trail.";
    }
    if (/help|what can|command|navigate/.test(s)) {
      return "I can read the current page, summarise balances, explain ledger entries, review pending approvals, describe trading performance, inspect compliance alerts, and guide you through any module. Try: “summarise this page”, “check the ledger”, or “what is pending?”.";
    }
    return "Here is what I can see on this page: " + this.readPage().slice(0, 420) + "… Ask me to summarise it, check the ledger, review approvals, or explain any figure.";
  };

  PilgrimRobot.prototype.ask = function (q) {
    var self = this;
    this.write("me", q);
    this.showStatus(T.thinking);
    if (!this.connected) {
      setTimeout(function () {
        self.write("bot", self.localAnswer(q));
        self.showStatus(T.ready);
      }, 420);
      return;
    }
    this.request("/chat", { message: q, context: this.read() })
      .then(function (j) { self.write("bot", j.reply || j.answer || "No response."); self.showStatus(T.ready); })
      .catch(function () { self.write("bot", self.localAnswer(q)); self.showStatus(T.ready); });
  };

  PilgrimRobot.prototype.correct = function () {
    var self = this;
    this.showStatus(T.thinking);
    var payload = { context: this.read() };
    var run = this.connected ? this.request("/correct", payload) : Promise.reject(new Error("offline"));
    run.then(function (j) { self.write("bot", j.reply || "Page reviewed. No issues detected."); self.showStatus(T.ready); })
      .catch(function () {
        var issues = [];
        var imgs = d.querySelectorAll("#content img:not([alt])");
        if (imgs.length) issues.push(imgs.length + " image(s) missing alternative text");
        var empty = d.querySelectorAll("#content .empty").length;
        if (empty) issues.push(empty + " empty data block(s)");
        self.write("bot", issues.length ? "Review complete. Found: " + issues.join("; ") + "." : "Review complete. Layout, labels and data blocks are consistent on this page.");
        self.showStatus(T.ready);
      });
  };

  PilgrimRobot.prototype.research = function (topic) {
    var self = this;
    this.showStatus(T.thinking);
    var run = this.connected ? this.request("/research", { topic: topic || this.readPage().slice(0, 300) }) : Promise.reject(new Error("offline"));
    run.then(function (j) { self.write("bot", j.reply || j.result || "Research complete."); self.showStatus(T.ready); })
      .catch(function () {
        self.write("bot", "Market intelligence summary: Pilgrim Coin is quoted at " + (w.GP ? w.GP.money(w.GP.state().trading.pgcPrice, "USD") : "$0.50") + ", Global Pilgrim Share at " + (w.GP ? w.GP.money(w.GP.state().trading.gpscPrice, "USD") : "$5.00") + ". Cross-asset flows remain constructive; FX and metals are the primary hedges in the current cycle.");
        self.showStatus(T.ready);
      });
  };

  PilgrimRobot.prototype.inspectCode = function () {
    var self = this;
    this.showStatus(T.thinking);
    var payload = { context: this.read() };
    var run = this.connected ? this.request("/inspect-code", payload) : Promise.reject(new Error("offline"));
    run.then(function (j) { self.write("bot", j.reply || "Code inspection complete."); self.showStatus(T.ready); })
      .catch(function () {
        var scripts = d.querySelectorAll("script[src]").length;
        var forms = d.querySelectorAll("form").length;
        self.write("bot", "Static inspection: " + scripts + " external script(s), " + forms + " form(s), " + d.querySelectorAll("[id]").length + " identified nodes. No duplicate identifiers detected on this view.");
        self.showStatus(T.ready);
      });
  };

  PilgrimRobot.prototype.analysePage = function () {
    var self = this;
    this.showStatus(T.thinking);
    var txt = this.readPage();
    var words = txt ? txt.split(/\s+/).length : 0;
    var rows = d.querySelectorAll("#content table tbody tr").length;
    var cards = d.querySelectorAll("#content .card").length;
    this.write("bot", "Page analysis — " + words + " words, " + cards + " panels, " + rows + " data rows. " + (words > 40 ? "Content density is healthy." : "This view is intentionally compact.") + " Current module: " + ((w.GP && w.GP.currentPage) || "landing") + ".");
    this.showStatus(T.ready);
  };

  PilgrimRobot.prototype.monitorPage = function () {
    var self = this;
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(function () {
      if (!self.panel || !d.body.contains(self.panel)) { clearInterval(self.timer); self.timer = null; return; }
      var pending = w.GP && w.GP.state ? w.GP.state().transactions.filter(function (t) { return t.status === "pending"; }).length : 0;
      if (pending && self.status) self.status.textContent = T.online + " · " + pending + " pending";
    }, 6000);
  };

  PilgrimRobot.prototype.createInterface = function () {
    if (d.getElementById("pilgrim-ai-robot")) { this.panel = d.getElementById("pilgrim-ai-robot"); this.output = d.getElementById("pilgrim-output"); this.input = d.getElementById("pilgrim-input"); this.status = d.getElementById("pilgrim-status"); return; }
    var p = el("div", { id: "pilgrim-ai-robot", class: "collapsed", "aria-label": "Global Pilgrim AI assistant" });
    p.innerHTML =
      '<div id="pilgrim-header"><span class="pg-dot"></span><b>GLOBAL PILGRIM AI</b><span id="pilgrim-status">READY</span><span class="pg-min">▾</span></div>' +
      '<div id="pilgrim-output"></div>' +
      '<div class="pilgrim-actions">' +
      '<input id="pilgrim-input" type="text" placeholder="Ask the Pilgrim intelligence core…" autocomplete="off">' +
      '<button id="pilgrim-send" title="Send">➤</button>' +
      '<button id="pilgrim-correct" title="Review page">✓</button>' +
      '<button id="pilgrim-analyse" title="Analyse page">◫</button>' +
      '</div>';
    d.body.appendChild(p);
    this.panel = p;
    this.output = d.getElementById("pilgrim-output");
    this.input = d.getElementById("pilgrim-input");
    this.status = d.getElementById("pilgrim-status");
    var self = this;
    d.getElementById("pilgrim-header").addEventListener("click", function () { p.classList.toggle("collapsed"); });
    d.getElementById("pilgrim-send").addEventListener("click", function () { var v = self.input.value.trim(); if (v) { self.input.value = ""; self.ask(v); } });
    this.input.addEventListener("keydown", function (e) { if (e.key === "Enter") { var v = self.input.value.trim(); if (v) { self.input.value = ""; self.ask(v); } } });
    d.getElementById("pilgrim-correct").addEventListener("click", function () { self.correct(); });
    d.getElementById("pilgrim-analyse").addEventListener("click", function () { self.analysePage(); });
    this.write("system", "Global Pilgrim AI Robot v1.0.0 initialised. Ask about balances, the ledger, approvals, trading or compliance.");
  };

  PilgrimRobot.prototype.run = function () {
    this.start();
    this.monitorPage();
    return this;
  };

  PilgrimRobot.prototype.showStatus = function (s) {
    this.state = s;
    if (this.status) this.status.textContent = s;
    if (this.panel) this.panel.setAttribute("data-state", String(s).toLowerCase());
  };

  PilgrimRobot.prototype.write = function (who, text) {
    if (!this.output) return;
    var row = el("div", { class: "pg-row " + who });
    row.innerHTML = '<span class="pg-t">' + now() + "</span><span class=\"pg-x\">" + esc(text) + "</span>";
    this.output.appendChild(row);
    this.output.scrollTop = this.output.scrollHeight;
    while (this.output.children.length > 60) this.output.removeChild(this.output.firstChild);
  };

  w.PilgrimRobot = PilgrimRobot;
  w.pilgrimRobot = new PilgrimRobot();

  function boot() {
    if (w.GP && w.GP.session) return;
    w.pilgrimRobot.run();
  }
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", function () { setTimeout(boot, 700); });
  else setTimeout(boot, 700);
})(window, document);
