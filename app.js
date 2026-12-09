/* ============================================================================
   GLOBAL PILGRIM UNIVERSAL BANKING & FINANCIAL MARKET SYSTEM
   app.js — Core engine: state, double-entry ledger, auth, router, shell
   Founder & Owner: Olawale Abdul-ganiyu Adeshina ("Adegan95")
   ============================================================================ */
(function () {
  "use strict";

  const GP = window.GP = window.GP || {};
  const VERSION = "1.0.0";
  const STORE_KEY = "gp_universal_bank_v1";
  const SESSION_KEY = "gp_session_v1";

  /* ------------------------------------------------------------------ */
  /* Utilities                                                          */
  /* ------------------------------------------------------------------ */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  GP.$ = $; GP.$$ = $$;

  GP.esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  };

  GP.uid = function (p) {
    return (p || "ID") + "-" + Date.now().toString(36).toUpperCase() +
      Math.random().toString(36).slice(2, 6).toUpperCase();
  };

  GP.ref = function () {
    const d = new Date();
    const ymd = d.getFullYear().toString() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0");
    return "GP" + ymd + Math.floor(100000 + Math.random() * 900000);
  };

  GP.now = () => new Date().toISOString();

  GP.fmtDate = function (iso, withTime) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (isNaN(d)) return "—";
    const date = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    if (!withTime) return date;
    return date + " · " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  };

  const CUR = {
    NGN: { sym: "₦", name: "Nigerian Naira", flag: "🇳🇬", country: "Nigeria" },
    USD: { sym: "$", name: "US Dollar", flag: "🇺🇸", country: "United States" },
    GBP: { sym: "£", name: "Pound Sterling", flag: "🇬🇧", country: "United Kingdom" },
    CNY: { sym: "¥", name: "Chinese Yuan", flag: "🇨🇳", country: "China" },
    EUR: { sym: "€", name: "Euro", flag: "🇪🇺", country: "European Union" }
  };
  GP.CUR = CUR;

  GP.money = function (amount, cur) {
    cur = cur || "NGN";
    const c = CUR[cur] || { sym: cur + " " };
    const n = Number(amount || 0);
    return c.sym + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  GP.num = n => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  GP.pct = n => (n >= 0 ? "+" : "") + Number(n || 0).toFixed(2) + "%";

  GP.toast = function (msg, type) {
    const box = $("#toasts");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toast " + (type || "ok");
    el.innerHTML = '<span>' + (type === "err" ? "⚠️" : type === "warn" ? "🔔" : "✅") + "</span><div>" + GP.esc(msg) + "</div>";
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(30px)";
      el.style.transition = ".3s";
      setTimeout(() => el.remove(), 320);
    }, 4200);
  };

  GP.download = function (filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  /* ------------------------------------------------------------------ */
  /* Static reference data                                              */
  /* ------------------------------------------------------------------ */
  const BANKS = [
    { name: "Global Pilgrim Bank", code: "999001", swift: "GPBKNGLA" },
    { name: "Access Bank", code: "044", swift: "ABNGNGLA" },
    { name: "Zenith Bank", code: "057", swift: "ZEIBNGLA" },
    { name: "Guaranty Trust Bank", code: "058", swift: "GTBINGLA" },
    { name: "United Bank for Africa", code: "033", swift: "UNAFNGLA" },
    { name: "First Bank of Nigeria", code: "011", swift: "FBNINGLA" },
    { name: "Union Bank", code: "032", swift: "UBNINGLA" },
    { name: "Fidelity Bank", code: "070", swift: "FIDTNGLA" },
    { name: "Stanbic IBTC Bank", code: "221", swift: "SBICNGLA" },
    { name: "Wema Bank", code: "035", swift: "WEMANGLA" },
    { name: "Polaris Bank", code: "076", swift: "PLRSNGLA" },
    { name: "Kuda Microfinance Bank", code: "50211", swift: "KUDAINGA" },
    { name: "OPay Digital Services", code: "999992", swift: "OPAYNGLA" },
    { name: "PalmPay", code: "999991", swift: "PALMNGLA" },
    { name: "Moniepoint MFB", code: "50515", swift: "MONINGLA" },
    { name: "Citibank Nigeria", code: "023", swift: "CITINGLA" },
    { name: "Standard Chartered", code: "068", swift: "SCBLNGLA" },
    { name: "Ecobank Nigeria", code: "050", swift: "ECOCNGLA" }
  ];
  GP.BANKS = BANKS;

  const COA = {
    "1000": { name: "Cash & Settlement Assets", type: "asset" },
    "1010": { name: "Central Bank Settlement Account", type: "asset" },
    "1100": { name: "NIP / Payment Switch Clearing", type: "asset" },
    "1200": { name: "Trading & Market Clearing", type: "asset" },
    "1300": { name: "Loans & Advances", type: "asset" },
    "1500": { name: "Fixed Assets", type: "asset" },
    "2000": { name: "Customer Deposit Liabilities", type: "liability" },
    "2100": { name: "Interbank Payable", type: "liability" },
    "2200": { name: "Customer Trading Profit Payable", type: "liability" },
    "3000": { name: "Share Capital", type: "equity" },
    "3100": { name: "Retained Earnings", type: "equity" },
    "4000": { name: "Fees & Commission Income", type: "income" },
    "4100": { name: "Trading & Market Income", type: "income" },
    "4200": { name: "Interest Income", type: "income" },
    "4300": { name: "Foreign Exchange Gains", type: "income" },
    "5000": { name: "Operating Expenses", type: "expense" },
    "5100": { name: "Staff Costs", type: "expense" },
    "5200": { name: "Infrastructure & Technology", type: "expense" }
  };
  GP.COA = COA;

  /* ------------------------------------------------------------------ */
  /* Seed                                                               */
  /* ------------------------------------------------------------------ */
  function acctNumber(seed) {
    return "0" + String(seed).padStart(9, "0").slice(-9);
  }

  function seedState() {
    const now = Date.now();
    const iso = ms => new Date(now - ms).toISOString();
    const DAY = 86400000;

    const customers = [
      {
        id: "CUS-0001", firstName: "Olawale", lastName: "Abdul-ganiyu Adeshina", name: "Olawale Abdul-ganiyu Adeshina",
        alias: "Adegan95", email: "adegan95@gmail.com", phone: "+2348033000100",
        bvn: "22203477535", nin: "11223344556", password: "Adegan95@2026",
        type: "Individual", status: "active", tier: 3, role: "owner",
        kyc: { bvn: true, nin: true, phone: true, id: true }, activationPaid: true,
        address: "Global Pilgrim House, Victoria Island, Lagos", occupation: "Founder & Chairman",
        createdAt: iso(420 * DAY), avatar: "OA"
      },
      {
        id: "CUS-1001", firstName: "Adewale", lastName: "Johnson", name: "Adewale Johnson",
        email: "adewale.johnson@example.com", phone: "+2348031234567",
        bvn: "22123456789", nin: "12345678901", password: "Customer@2026",
        type: "Individual", status: "active", tier: 3, role: "customer",
        kyc: { bvn: true, nin: true, phone: true, id: true }, activationPaid: true,
        address: "12 Adeola Odeku Street, Victoria Island, Lagos", occupation: "Oil & Gas Consultant",
        createdAt: iso(300 * DAY), avatar: "AJ"
      },
      {
        id: "CUS-1002", firstName: "Chiamaka", lastName: "Okafor", name: "Chiamaka Okafor",
        email: "chiamaka.okafor@example.com", phone: "+2348065554433",
        bvn: "22876543210", nin: "98765432101", password: "Customer@2026",
        type: "Individual", status: "active", tier: 3, role: "customer",
        kyc: { bvn: true, nin: true, phone: true, id: false }, activationPaid: true,
        address: "8 Gana Street, Maitama, Abuja", occupation: "Import & Export Merchant",
        createdAt: iso(240 * DAY), avatar: "CO"
      },
      {
        id: "CUS-1003", firstName: "Musa", lastName: "Ibrahim", name: "Musa Ibrahim",
        email: "musa.ibrahim@example.com", phone: "+2348091112233",
        bvn: "22998877665", nin: "45678912301", password: "Customer@2026",
        type: "Individual", status: "pending", tier: 1, role: "customer",
        kyc: { bvn: false, nin: false, phone: true, id: false }, activationPaid: false,
        address: "44 Ahmadu Bello Way, Kaduna", occupation: "Agro Trader",
        createdAt: iso(6 * DAY), avatar: "MI"
      },
      {
        id: "CUS-1004", firstName: "Grace", lastName: "Adeyemi", name: "Grace Adeyemi",
        email: "grace.adeyemi@example.com", phone: "+2347012223344",
        bvn: "22765432109", nin: "32109876541", password: "Customer@2026",
        type: "Individual", status: "active", tier: 2, role: "customer",
        kyc: { bvn: true, nin: true, phone: true, id: true }, activationPaid: true,
        address: "27 Oba Akran Avenue, Ikeja, Lagos", occupation: "Pharmacist",
        createdAt: iso(180 * DAY), avatar: "GA"
      },
      {
        id: "CUS-1005", firstName: "Global", lastName: "Pilgrim Trading Ltd", name: "Global Pilgrim Trading Ltd",
        email: "treasury@pilgrimtrading.example", phone: "+2347009990011",
        bvn: "22001122334", nin: "55667788990", password: "Corporate@2026",
        type: "Corporate", status: "active", tier: 3, role: "customer",
        kyc: { bvn: true, nin: true, phone: true, id: true }, activationPaid: true,
        address: "Plot 5, Marina, Lagos Island, Lagos", occupation: "Commodity Trading",
        createdAt: iso(500 * DAY), avatar: "GP"
      },
      {
        id: "CUS-1006", firstName: "Demo", lastName: "Customer", name: "Demo Customer",
        email: "customer@pilgrim.bank", phone: "+2348000000001",
        bvn: "22334455667", nin: "66778899001", password: "Pilgrim@2026",
        type: "Individual", status: "active", tier: 3, role: "customer",
        kyc: { bvn: true, nin: true, phone: true, id: true }, activationPaid: true,
        address: "1 Pilgrim Plaza, Lekki, Lagos", occupation: "Investor",
        createdAt: iso(120 * DAY), avatar: "DC"
      }
    ];

    const accounts = [];
    let n = 1000000001;
    const mkAcc = (cid, cur, type, balance, status) => {
      const a = {
        id: "ACC-" + n, number: acctNumber(n), customerId: cid, currency: cur, type: type || "Current",
        balance: balance || 0, status: status || "active", limit: cur === "NGN" ? 5000000 : 50000,
        openedAt: iso(200 * DAY), branch: "Lagos HQ"
      };
      n++;
      accounts.push(a);
      return a;
    };

    mkAcc("CUS-0001", "NGN", "Current", 125000000, "active");
    mkAcc("CUS-0001", "USD", "Domiciliary", 480000, "active");
    mkAcc("CUS-0001", "GBP", "Domiciliary", 95000, "active");
    mkAcc("CUS-1001", "NGN", "Current", 2480500, "active");
    mkAcc("CUS-1001", "USD", "Domiciliary", 8250, "active");
    mkAcc("CUS-1002", "NGN", "Current", 7120000, "active");
    mkAcc("CUS-1002", "GBP", "Domiciliary", 3400, "active");
    mkAcc("CUS-1003", "NGN", "Savings", 0, "pending");
    mkAcc("CUS-1004", "NGN", "Savings", 950000, "active");
    mkAcc("CUS-1004", "EUR", "Domiciliary", 1200, "active");
    mkAcc("CUS-1005", "NGN", "Corporate", 45000000, "active");
    mkAcc("CUS-1005", "USD", "Corporate", 120000, "active");
    mkAcc("CUS-1005", "CNY", "Corporate", 300000, "active");
    mkAcc("CUS-1006", "NGN", "Current", 5250000, "active");
    mkAcc("CUS-1006", "USD", "Domiciliary", 12500, "active");
    mkAcc("CUS-1006", "GBP", "Domiciliary", 4200, "active");
    mkAcc("CUS-1006", "CNY", "Domiciliary", 30000, "active");
    mkAcc("CUS-1006", "EUR", "Domiciliary", 2800, "active");

    const transactions = [
      {
        id: "TX-900001", ref: "GP20261201000101", type: "transfer_external", channel: "NIP",
        customerId: "CUS-1006", accountId: accounts[13].id, direction: "out",
        amount: 250000, currency: "NGN", fee: 52.5, status: "successful",
        fromBank: "Global Pilgrim Bank", fromAccount: accounts[13].number,
        toBank: "Zenith Bank", toAccount: "2087654321", toName: "Emeka Nwosu",
        narration: "Personal payment", risk: "low", createdAt: iso(2 * DAY),
        maker: "CUS-1006", checker: "SYSTEM", sessionId: "NIP-" + Math.random().toString(36).slice(2, 12).toUpperCase()
      },
      {
        id: "TX-900002", ref: "GP20261201000102", type: "deposit", channel: "Branch",
        customerId: "CUS-1002", accountId: accounts[5].id, direction: "in",
        amount: 1500000, currency: "NGN", fee: 0, status: "successful",
        fromBank: "Cash Deposit", fromAccount: "—", toBank: "Global Pilgrim Bank", toAccount: accounts[5].number,
        toName: "Chiamaka Okafor", narration: "Cash deposit — Lagos HQ", risk: "low",
        createdAt: iso(1.6 * DAY), maker: "ADM-001", checker: "ADM-001", sessionId: "BR-" + Date.now()
      },
      {
        id: "TX-900003", ref: "GP20261201000103", type: "credit", channel: "Admin",
        customerId: "CUS-1001", accountId: accounts[3].id, direction: "in",
        amount: 3200000, currency: "NGN", fee: 0, status: "pending",
        fromBank: "Global Pilgrim Bank", fromAccount: "999001", toBank: "Global Pilgrim Bank", toAccount: accounts[3].number,
        toName: "Adewale Johnson", narration: "Salary credit — Q4 bonus", risk: "medium",
        createdAt: iso(0.4 * DAY), maker: "ADM-001", checker: null, sessionId: "ADM-" + Date.now()
      },
      {
        id: "TX-900004", ref: "GP20261201000104", type: "transfer_internal", channel: "Mobile",
        customerId: "CUS-1006", accountId: accounts[13].id, direction: "out",
        amount: 180000, currency: "NGN", fee: 0, status: "successful",
        fromBank: "Global Pilgrim Bank", fromAccount: accounts[13].number,
        toBank: "Global Pilgrim Bank", toAccount: accounts[3].number, toName: "Adewale Johnson",
        narration: "Contract settlement", risk: "low", createdAt: iso(0.9 * DAY),
        maker: "CUS-1006", checker: "SYSTEM", sessionId: "INT-" + Date.now()
      },
      {
        id: "TX-900005", ref: "GP20261201000105", type: "transfer_external", channel: "SWIFT",
        customerId: "CUS-1005", accountId: accounts[11].id, direction: "out",
        amount: 42000, currency: "USD", fee: 25, status: "successful",
        fromBank: "Global Pilgrim Bank", fromAccount: accounts[11].number,
        toBank: "Standard Chartered", toAccount: "GB29NWBK60161331926819", toName: "Pilgrim Commodities FZE",
        narration: "International trade settlement", risk: "low", createdAt: iso(3 * DAY),
        maker: "CUS-1005", checker: "ADM-001", sessionId: "SW-" + Date.now()
      },
      {
        id: "TX-900006", ref: "GP20261201000106", type: "withdrawal", channel: "ATM",
        customerId: "CUS-1004", accountId: accounts[8].id, direction: "out",
        amount: 60000, currency: "NGN", fee: 35, status: "successful",
        fromBank: "Global Pilgrim Bank", fromAccount: accounts[8].number,
        toBank: "ATM Cash", toAccount: "VISA-4539", toName: "Grace Adeyemi",
        narration: "ATM withdrawal — Ikeja", risk: "low", createdAt: iso(1.2 * DAY),
        maker: "CUS-1004", checker: "SYSTEM", sessionId: "ATM-" + Date.now()
      },
      {
        id: "TX-900007", ref: "GP20261201000107", type: "credit", channel: "Admin",
        customerId: "CUS-1003", accountId: accounts[7].id, direction: "in",
        amount: 250000, currency: "NGN", fee: 0, status: "pending",
        fromBank: "Global Pilgrim Bank", fromAccount: "999001", toBank: "Global Pilgrim Bank", toAccount: accounts[7].number,
        toName: "Musa Ibrahim", narration: "Account activation credit", risk: "high",
        createdAt: iso(0.2 * DAY), maker: "ADM-001", checker: null, sessionId: "ADM-" + Date.now()
      },
      {
        id: "TX-900008", ref: "GP20261201000108", type: "transfer_external", channel: "NIP",
        customerId: "CUS-1001", accountId: accounts[3].id, direction: "out",
        amount: 890000, currency: "NGN", fee: 52.5, status: "failed",
        fromBank: "Global Pilgrim Bank", fromAccount: accounts[3].number,
        toBank: "Access Bank", toAccount: "0123456789", toName: "Customer One",
        narration: "Vendor payment", risk: "medium", createdAt: iso(4 * DAY),
        maker: "CUS-1001", checker: "SYSTEM", sessionId: "NIP-" + Date.now()
      }
    ];

    const journals = [];
    const J = (date, narration, ref, lines, by) => journals.push({
      id: GP.uid("JE"), date, narration, ref, lines, postedBy: by || "SYSTEM", postedAt: date, status: "posted"
    });

    J(iso(420 * DAY), "Opening share capital — Global Pilgrim Bank Plc", "CAP-0001", [
      { code: "1000", name: "Cash & Settlement Assets", type: "asset", debit: 500000000, credit: 0, currency: "NGN" },
      { code: "3000", name: "Share Capital", type: "equity", debit: 0, credit: 500000000, currency: "NGN" }
    ], "ADM-001");

    accounts.forEach(a => {
      if (a.balance > 0) {
        const c = customers.find(x => x.id === a.customerId);
        J(a.openedAt, "Opening balance — " + (c ? c.name : a.customerId), "OPEN-" + a.number, [
          { code: "1000", name: "Cash & Settlement Assets", type: "asset", debit: a.balance, credit: 0, currency: a.currency },
          { code: "2000-" + a.number, name: "Deposit — " + (c ? c.name : a.number), type: "liability", debit: 0, credit: a.balance, currency: a.currency }
        ], "SYSTEM");
      }
    });

    J(iso(30 * DAY), "Trading & market income — realised", "TRD-0001", [
      { code: "1200", name: "Trading & Market Clearing", type: "asset", debit: 4250000, credit: 0, currency: "NGN" },
      { code: "4100", name: "Trading & Market Income", type: "income", debit: 0, credit: 4250000, currency: "NGN" }
    ], "SYSTEM");
    J(iso(20 * DAY), "Fee & commission income — NIP transfers", "FEE-0001", [
      { code: "1000", name: "Cash & Settlement Assets", type: "asset", debit: 1860000, credit: 0, currency: "NGN" },
      { code: "4000", name: "Fees & Commission Income", type: "income", debit: 0, credit: 1860000, currency: "NGN" }
    ], "SYSTEM");
    J(iso(15 * DAY), "Operating expenses — technology & staff", "OPX-0001", [
      { code: "5000", name: "Operating Expenses", type: "expense", debit: 920000, credit: 0, currency: "NGN" },
      { code: "5100", name: "Staff Costs", type: "expense", debit: 1480000, credit: 0, currency: "NGN" },
      { code: "1000", name: "Cash & Settlement Assets", type: "asset", debit: 0, credit: 2400000, currency: "NGN" }
    ], "SYSTEM");

    const instruments = [
      { symbol: "PGC", name: "Pilgrim Coin", market: "Crypto", price: 0.5, prev: 0.5, vol: 0.012, currency: "USD", icon: "🪙" },
      { symbol: "GPSC", name: "Global Pilgrim Share", market: "Equities", price: 5, prev: 5, vol: 0.008, currency: "USD", icon: "📜" },
      { symbol: "BTCUSD", name: "Bitcoin / USD", market: "Crypto", price: 96420, prev: 96110, vol: 0.006, currency: "USD", icon: "₿" },
      { symbol: "ETHUSD", name: "Ethereum / USD", market: "Crypto", price: 3280.5, prev: 3268.2, vol: 0.007, currency: "USD", icon: "Ξ" },
      { symbol: "XAUUSD", name: "Gold Spot", market: "Metals", price: 2640.8, prev: 2632.4, vol: 0.003, currency: "USD", icon: "🥇" },
      { symbol: "EURUSD", name: "Euro / US Dollar", market: "Forex", price: 1.0862, prev: 1.0851, vol: 0.0015, currency: "USD", icon: "🇪🇺" },
      { symbol: "GBPUSD", name: "Sterling / US Dollar", market: "Forex", price: 1.2714, prev: 1.2732, vol: 0.0016, currency: "USD", icon: "🇬🇧" },
      { symbol: "USDJPY", name: "US Dollar / Yen", market: "Forex", price: 154.22, prev: 154.05, vol: 0.0018, currency: "USD", icon: "🇯🇵" },
      { symbol: "USOIL", name: "Crude Oil WTI", market: "Energy", price: 71.42, prev: 70.88, vol: 0.005, currency: "USD", icon: "🛢️" },
      { symbol: "NAS100", name: "Nasdaq 100", market: "Indices", price: 20850.4, prev: 20790.1, vol: 0.004, currency: "USD", icon: "📊" },
      { symbol: "SPX500", name: "S&P 500", market: "Indices", price: 5930.2, prev: 5918.6, vol: 0.003, currency: "USD", icon: "📈" },
      { symbol: "AAPL", name: "Apple Inc.", market: "Equities", price: 243.18, prev: 241.9, vol: 0.004, currency: "USD", icon: "🍎" }
    ].map(i => {
      const hist = [];
      let p = i.prev;
      for (let k = 0; k < 48; k++) {
        p = p * (1 + (Math.random() - 0.48) * i.vol * 2.2);
        hist.push(Number(p.toFixed(i.price < 10 ? 4 : 2)));
      }
      hist[hist.length - 1] = i.price;
      return Object.assign(i, { history: hist });
    });

    const wallets = [
      { id: "WAL-USD", currency: "USD", country: "United States", address: "GPUSD-8f3a2c91-4b7e-US", mined: 250, rate: 50, network: "6G-001" },
      { id: "WAL-GBP", currency: "GBP", country: "United Kingdom", address: "GPGBP-2d91ab77-9c31-UK", mined: 150, rate: 50, network: "5G-001" },
      { id: "WAL-CNY", currency: "CNY", country: "China", address: "GPCNY-71ce44a2-3f08-CN", mined: 300, rate: 50, network: "6G-001" },
      { id: "WAL-NGN", currency: "NGN", country: "Nigeria", address: "GPNGN-b40f9d15-77ae-NG", mined: 500, rate: 50, network: "4G-001" },
      { id: "WAL-EUR", currency: "EUR", country: "European Union", address: "GPEUR-c58e1a09-2d64-EU", mined: 200, rate: 50, network: "5G-001" },
      { id: "WAL-PGC", currency: "PGC", country: "Global", address: "GPPGC-0x9f4c22d8a1e6", mined: 1000, rate: 50, network: "SAT-001" }
    ];

    const cards = [
      { id: "CRD-1001", customerId: "CUS-1006", brand: "Visa", type: "Virtual Debit", currency: "USD", number: "4539 1182 7740 5521", cvv: "418", expiry: "09/29", bin: "453911", serial: "4G-001", status: "active", balance: 12500, createdAt: iso(60 * DAY) },
      { id: "CRD-1002", customerId: "CUS-1006", brand: "Mastercard", type: "Virtual Debit", currency: "NGN", number: "5412 7730 1184 9022", cvv: "772", expiry: "11/28", bin: "541277", serial: "5G-001", status: "active", balance: 850000, createdAt: iso(45 * DAY) },
      { id: "CRD-1003", customerId: "CUS-1001", brand: "Verve", type: "Virtual Debit", currency: "NGN", number: "5061 9922 4471 0083", cvv: "305", expiry: "03/29", bin: "506199", serial: "3G-001", status: "active", balance: 240000, createdAt: iso(30 * DAY) }
    ];

    const chats = [
      {
        id: "CHT-1006", customerId: "CUS-1006", updatedAt: iso(0.05 * DAY),
        messages: [
          { from: "customer", text: "Good morning. I initiated a USD transfer to Standard Chartered earlier — can you confirm the SWIFT status?", at: iso(0.2 * DAY) },
          { from: "admin", text: "Good morning. The SWIFT MT103 was acknowledged by the receiving institution. Settlement is expected within the current cycle.", at: iso(0.15 * DAY) },
          { from: "customer", text: "Thank you. Also, is the Pilgrim Coin robot active on my account?", at: iso(0.05 * DAY) },
          { from: "admin", text: "Robot trading is enabled per customer consent. You can pause it any time from Trading → Robot Control.", at: iso(0.04 * DAY) }
        ]
      },
      {
        id: "CHT-1001", customerId: "CUS-1001", updatedAt: iso(1 * DAY),
        messages: [
          { from: "customer", text: "Please confirm the status of my salary credit.", at: iso(1.1 * DAY) },
          { from: "admin", text: "It is pending maker-checker approval. Once the checker authorises it, the credit posts immediately.", at: iso(1 * DAY) }
        ]
      }
    ];

    const audit = [
      { id: "AUD-001", actor: "ADM-001", action: "LOGIN", detail: "Administrator signed in from Lagos, NG · 102.89.44.12", at: iso(0.02 * DAY), ip: "102.89.44.12" },
      { id: "AUD-002", actor: "ADM-001", action: "CREDIT_INITIATED", detail: "Credit of ₦3,200,000 initiated for Adewale Johnson — pending checker", at: iso(0.4 * DAY), ip: "102.89.44.12" },
      { id: "AUD-003", actor: "SYSTEM", action: "FRAUD_ALERT", detail: "Velocity rule triggered on account 0100000013 — 4 outbound transfers in 10 minutes", at: iso(0.6 * DAY), ip: "internal" },
      { id: "AUD-004", actor: "ADM-001", action: "KYC_VERIFIED", detail: "BVN and NIN verified for Chiamaka Okafor", at: iso(1.4 * DAY), ip: "102.89.44.12" },
      { id: "AUD-005", actor: "SYSTEM", action: "SETTLEMENT", detail: "NIP net settlement cycle completed — 3 institutions, ₦8,420,000 cleared", at: iso(1.8 * DAY), ip: "internal" }
    ];

    const alerts = [
      { id: "ALR-001", level: "high", title: "Transaction velocity", detail: "Account 0100000013 recorded 4 outbound transfers within 10 minutes.", at: iso(0.6 * DAY), status: "open", customerId: "CUS-1006" },
      { id: "ALR-002", level: "medium", title: "High-value credit pending", detail: "₦3,200,000 credit awaiting dual authorization.", at: iso(0.4 * DAY), status: "open", customerId: "CUS-1001" },
      { id: "ALR-003", level: "low", title: "New device sign-in", detail: "Customer signed in from a new device in Abuja.", at: iso(1.1 * DAY), status: "reviewed", customerId: "CUS-1002" }
    ];

    const institutions = [
      { id: "INS-001", name: "Global Pilgrim Bank Plc", code: "999001", type: "Commercial Bank", status: "licensed", capital: 200000000000, liquidity: 68.4, branches: 6 },
      { id: "INS-002", name: "Zenith Bank Plc", code: "057", type: "Commercial Bank", status: "licensed", capital: 289000000000, liquidity: 71.2, branches: 420 },
      { id: "INS-003", name: "Access Bank Plc", code: "044", type: "Commercial Bank", status: "licensed", capital: 251000000000, liquidity: 66.8, branches: 380 },
      { id: "INS-004", name: "Guaranty Trust Bank", code: "058", type: "Commercial Bank", status: "licensed", capital: 242000000000, liquidity: 74.1, branches: 240 },
      { id: "INS-005", name: "Kuda Microfinance Bank", code: "50211", type: "Microfinance Bank", status: "licensed", capital: 12000000000, liquidity: 58.5, branches: 1 }
    ];

    const branches = [
      { id: "BR-001", name: "Lagos Head Office", city: "Lagos", country: "Nigeria", code: "GP-LAG-001", status: "open" },
      { id: "BR-002", name: "Abuja Corporate Branch", city: "Abuja", country: "Nigeria", code: "GP-ABJ-002", status: "open" },
      { id: "BR-003", name: "Kano Regional Branch", city: "Kano", country: "Nigeria", code: "GP-KAN-003", status: "open" },
      { id: "BR-004", name: "Port Harcourt Branch", city: "Port Harcourt", country: "Nigeria", code: "GP-PHC-004", status: "open" },
      { id: "BR-005", name: "London Representative Office", city: "London", country: "United Kingdom", code: "GP-LON-005", status: "open" },
      { id: "BR-006", name: "Shanghai Representative Office", city: "Shanghai", country: "China", code: "GP-SHA-006", status: "open" }
    ];

    return {
      meta: { version: VERSION, createdAt: iso(0), seededAt: iso(0) },
      admin: {
        id: "ADM-001", name: "Olawale Abdul-ganiyu Adeshina", alias: "Adegan95",
        email: "adegan95@gmail.com", username: "adegan95", password: "Adegan95@2026",
        bvn: "22203477535", role: "Super Administrator", mfa: true, checkerPin: "2468",
        mainBalance: 18900000, profitBalance: 3750000, lastLogin: iso(0.02 * DAY)
      },
      settings: {
        bankName: "Global Pilgrim Bank Plc", swift: "GPBKNGLA", code: "999001",
        baseCurrency: "NGN", makerChecker: true, dualAuthThreshold: 1000000,
        fraudMonitoring: true, sessionMonitoring: true, ipRestriction: false,
        autoSettlement: true, robotTrading: true, dashboardMode: "general"
      },
      customers, accounts, transactions, journals, instruments, wallets, cards,
      chats, audit, alerts, institutions, branches,
      trading: {
        positions: [], trades: [], robot: true, realized: 0, unrealized: 0,
        lastTick: iso(0), pgcPrice: 0.5, gpscPrice: 5
      },
      sessions: [
        { id: "SES-001", user: "ADM-001", device: "Chrome · Windows", ip: "102.89.44.12", location: "Lagos, NG", at: iso(0.02 * DAY), current: true }
      ],
      notifications: [
        { id: "NTF-001", title: "Dual authorization required", detail: "₦3,200,000 credit awaiting checker approval.", at: iso(0.4 * DAY), read: false },
        { id: "NTF-002", title: "Fraud rule triggered", detail: "Velocity alert on account 0100000013.", at: iso(0.6 * DAY), read: false }
      ]
    };
  }

  /* ------------------------------------------------------------------ */
  /* State persistence                                                  */
  /* ------------------------------------------------------------------ */
  let state = null;
  let saveTimer = null;

  GP.load = function () {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.meta && parsed.meta.version === VERSION) return parsed;
      }
    } catch (e) { console.warn("State load failed", e); }
    const fresh = seedState();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(fresh)); } catch (e) {}
    return fresh;
  };

  GP.save = function (immediate) {
    if (!state) return;
    const write = () => {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
      catch (e) { console.warn("State save failed", e); }
    };
    if (immediate) { clearTimeout(saveTimer); write(); return; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(write, 180);
  };

  GP.reset = function () {
    localStorage.removeItem(STORE_KEY);
    localStorage.removeItem(SESSION_KEY);
    location.reload();
  };

  GP.state = () => state;

  /* ------------------------------------------------------------------ */
  /* Lookups                                                            */
  /* ------------------------------------------------------------------ */
  GP.customer = id => state.customers.find(c => c.id === id);
  GP.account = id => state.accounts.find(a => a.id === id);
  GP.accountsOf = cid => state.accounts.filter(a => a.customerId === cid);
  GP.accountByNumber = num => state.accounts.find(a => a.number === String(num).trim());
  GP.tx = id => state.transactions.find(t => t.id === id || t.ref === id);
  GP.primaryAccount = cid => GP.accountsOf(cid).find(a => a.currency === "NGN") || GP.accountsOf(cid)[0];

  GP.currencyTotals = function () {
    const out = {};
    Object.keys(CUR).forEach(c => { out[c] = 0; });
    state.accounts.forEach(a => { if (a.status !== "closed") out[a.currency] = (out[a.currency] || 0) + Number(a.balance || 0); });
    return out;
  };

  GP.totalDepositsNGN = function () {
    const rates = { NGN: 1, USD: 1540, GBP: 1950, CNY: 212, EUR: 1670 };
    return state.accounts.reduce((s, a) => s + Number(a.balance || 0) * (rates[a.currency] || 1), 0);
  };

  /* ------------------------------------------------------------------ */
  /* Double-entry ledger engine                                         */
  /* ------------------------------------------------------------------ */
  GP.postJournal = function (opts) {
    const lines = opts.lines || [];
    if (!lines.length) throw new Error("Journal must contain at least one line.");
    const currencies = new Set(lines.map(l => l.currency));
    if (currencies.size !== 1) throw new Error("Journal lines must use a single currency.");
    const debit = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
    const credit = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
    if (Math.abs(debit - credit) > 0.005) throw new Error("Unbalanced journal: debits " + debit + " ≠ credits " + credit);

    const entry = {
      id: GP.uid("JE"),
      date: opts.date || GP.now(),
      narration: opts.narration || "Journal entry",
      ref: opts.ref || GP.ref(),
      lines: lines.map(l => ({
        code: l.code, name: l.name || (COA[l.code] && COA[l.code].name) || l.code,
        type: l.type || (COA[l.code] && COA[l.code].type) || "asset",
        debit: Number(l.debit || 0), credit: Number(l.credit || 0), currency: l.currency
      })),
      postedBy: opts.postedBy || "SYSTEM",
      approvedBy: opts.approvedBy || null,
      status: "posted"
    };
    state.journals.unshift(entry);
    GP.audit(opts.postedBy || "SYSTEM", "JOURNAL_POSTED", entry.ref + " · " + entry.narration + " · " + GP.money(debit, lines[0].currency));
    GP.save();
    return entry;
  };

  GP.audit = function (actor, action, detail) {
    state.audit.unshift({ id: GP.uid("AUD"), actor, action, detail, at: GP.now(), ip: "102.89.44.12" });
    if (state.audit.length > 400) state.audit.length = 400;
  };

  GP.notify = function (title, detail) {
    state.notifications.unshift({ id: GP.uid("NTF"), title, detail, at: GP.now(), read: false });
    if (state.notifications.length > 60) state.notifications.length = 60;
  };

  GP.trialBalance = function (currency) {
    const map = {};
    state.journals.forEach(j => {
      j.lines.forEach(l => {
        if (currency && l.currency !== currency) return;
        const key = l.code;
        if (!map[key]) map[key] = { code: l.code, name: l.name, type: l.type, debit: 0, credit: 0, currency: l.currency };
        map[key].debit += Number(l.debit || 0);
        map[key].credit += Number(l.credit || 0);
      });
    });
    const rows = Object.values(map).sort((a, b) => a.code.localeCompare(b.code));
    return {
      rows,
      totalDebit: rows.reduce((s, r) => s + r.debit, 0),
      totalCredit: rows.reduce((s, r) => s + r.credit, 0)
    };
  };

  GP.financials = function (currency) {
    currency = currency || "NGN";
    const tb = GP.trialBalance(currency);
    let assets = 0, liabilities = 0, equity = 0, income = 0, expense = 0;
    tb.rows.forEach(r => {
      const net = r.debit - r.credit;
      if (r.type === "asset") assets += net;
      else if (r.type === "liability") liabilities += -net;
      else if (r.type === "equity") equity += -net;
      else if (r.type === "income") income += -net;
      else if (r.type === "expense") expense += net;
    });
    const netProfit = income - expense;
    return { assets, liabilities, equity, income, expense, netProfit, tb };
  };

  GP.pnl = function () {
    const f = GP.financials("NGN");
    const tradingRealised = state.trading.realized || 0;
    const tradingUnrealised = GP.unrealisedPL();
    return {
      fees: 1860000 + state.transactions.filter(t => t.status === "successful" && t.fee).reduce((s, t) => s + (t.currency === "NGN" ? t.fee : t.fee * 1540), 0),
      tradingRealised, tradingUnrealised,
      fxGains: 640000, interest: 1250000,
      opex: f.expense, staff: 1480000, tech: 920000,
      net: f.netProfit + tradingRealised + tradingUnrealised
    };
  };

  /* ------------------------------------------------------------------ */
  /* Money movement                                                     */
  /* ------------------------------------------------------------------ */
  GP.creditAccount = function (account, amount, narration, by, meta) {
    amount = Number(amount);
    if (!(amount > 0)) throw new Error("Amount must be greater than zero.");
    account.balance = Number(account.balance) + amount;
    GP.postJournal({
      narration, ref: (meta && meta.ref) || GP.ref(), postedBy: by || "SYSTEM",
      lines: [
        { code: "1000", name: "Cash & Settlement Assets", type: "asset", debit: amount, credit: 0, currency: account.currency },
        { code: "2000-" + account.number, name: "Deposit — " + (GP.customer(account.customerId) || {}).name, type: "liability", debit: 0, credit: amount, currency: account.currency }
      ]
    });
    return account;
  };

  GP.debitAccount = function (account, amount, narration, by, meta) {
    amount = Number(amount);
    if (!(amount > 0)) throw new Error("Amount must be greater than zero.");
    if (account.balance < amount) throw new Error("Insufficient balance in " + account.currency + " account.");
    account.balance = Number(account.balance) - amount;
    GP.postJournal({
      narration, ref: (meta && meta.ref) || GP.ref(), postedBy: by || "SYSTEM",
      lines: [
        { code: "2000-" + account.number, name: "Deposit — " + (GP.customer(account.customerId) || {}).name, type: "liability", debit: amount, credit: 0, currency: account.currency },
        { code: "1000", name: "Cash & Settlement Assets", type: "asset", debit: 0, credit: amount, currency: account.currency }
      ]
    });
    return account;
  };

  GP.recordTx = function (tx) {
    const full = Object.assign({
      id: GP.uid("TX"), ref: GP.ref(), status: "successful", fee: 0, risk: "low",
      createdAt: GP.now(), maker: GP.session ? GP.session.id : "SYSTEM",
      checker: "SYSTEM", sessionId: "GP-" + Date.now().toString(36).toUpperCase()
    }, tx);
    state.transactions.unshift(full);
    if (state.transactions.length > 800) state.transactions.length = 800;
    return full;
  };

  GP.nameEnquiry = function (accountNumber, bankCode) {
    const acct = GP.accountByNumber(accountNumber);
    if (acct) {
      const c = GP.customer(acct.customerId);
      return { ok: true, name: c ? c.name : "Global Pilgrim Customer", bank: "Global Pilgrim Bank", code: "999001", number: acct.number };
    }
    const bank = BANKS.find(b => b.code === String(bankCode)) || BANKS[1];
    const clean = String(accountNumber).replace(/\D/g, "");
    if (clean.length !== 10) return { ok: false, message: "NUBAN account numbers must be 10 digits." };
    const names = ["Emeka Nwosu", "Fatima Bello", "Tunde Bakare", "Ngozi Eze", "Ibrahim Sule", "Blessing Ojo", "Kelechi Obi", "Aisha Mohammed"];
    const idx = Number(clean.slice(-2)) % names.length;
    return { ok: true, name: names[idx], bank: bank.name, code: bank.code, number: clean };
  };

  GP.executeTransfer = function (opts) {
    const {
      customerId, accountId, toBank, toAccount, toName, amount, currency,
      narration, channel, international
    } = opts;
    const account = GP.account(accountId);
    if (!account) throw new Error("Source account not found.");
    const customer = GP.customer(customerId);
    if (!customer) throw new Error("Customer not found.");
    if (customer.status !== "active") throw new Error("Account is not active. Complete activation first.");
    if (!customer.activationPaid) throw new Error("Outbound transfers are locked until your account is activated by an inbound transfer from another bank.");
    if (account.status !== "active") throw new Error("This account is restricted.");
    amount = Number(amount);
    if (!(amount > 0)) throw new Error("Enter a valid amount.");
    const fee = international ? (currency === "NGN" ? 2500 : 25) : (currency === "NGN" ? 52.5 : 5);
    if (account.balance < amount + fee) throw new Error("Insufficient funds. Available: " + GP.money(account.balance, currency) + " (fee " + GP.money(fee, currency) + ").");

    const internal = toBank === "Global Pilgrim Bank" || toBank === "999001";
    let recipientAcct = null;
    if (internal) {
      recipientAcct = GP.accountByNumber(toAccount);
      if (!recipientAcct) throw new Error("Recipient account not found at Global Pilgrim Bank.");
      if (recipientAcct.currency !== currency) throw new Error("Currency mismatch: recipient account is " + recipientAcct.currency + ".");
      if (recipientAcct.id === account.id) throw new Error("Cannot transfer to the same account.");
    }

    const risk = amount >= 1000000 ? "high" : amount >= 250000 ? "medium" : "low";
    const tx = GP.recordTx({
      type: internal ? "transfer_internal" : "transfer_external",
      channel: channel || (international ? "SWIFT" : "NIP"),
      customerId, accountId, direction: "out",
      amount, currency, fee, status: "successful",
      fromBank: "Global Pilgrim Bank", fromAccount: account.number,
      toBank: internal ? "Global Pilgrim Bank" : toBank,
      toAccount, toName, narration: narration || "Transfer",
      risk, maker: customerId, checker: "SYSTEM",
      sessionId: (international ? "SW-" : "NIP-") + Date.now().toString(36).toUpperCase()
    });

    account.balance = Number(account.balance) - amount;
    GP.postJournal({
      narration: tx.narration + " — " + tx.ref, ref: tx.ref, postedBy: customerId,
      lines: [
        { code: "2000-" + account.number, name: "Deposit — " + customer.name, type: "liability", debit: amount, credit: 0, currency },
        { code: internal ? "2000-" + recipientAcct.number : "1100", name: internal ? "Deposit — " + GP.customer(recipientAcct.customerId).name : "NIP / Payment Switch Clearing", type: internal ? "liability" : "asset", debit: 0, credit: amount, currency }
      ]
    });

    if (fee > 0) {
      account.balance -= fee;
      GP.postJournal({
        narration: "Transfer fee — " + tx.ref, ref: tx.ref + "-FEE", postedBy: customerId,
        lines: [
          { code: "2000-" + account.number, name: "Deposit — " + customer.name, type: "liability", debit: fee, credit: 0, currency },
          { code: "4000", name: "Fees & Commission Income", type: "income", debit: 0, credit: fee, currency }
        ]
      });
    }

    if (internal) {
      recipientAcct.balance = Number(recipientAcct.balance) + amount;
      GP.postJournal({
        narration: "Inbound internal transfer — " + tx.ref, ref: tx.ref + "-IN", postedBy: "SYSTEM",
        lines: [
          { code: "2000-" + account.number, name: "Deposit — " + customer.name, type: "liability", debit: amount, credit: 0, currency },
          { code: "2000-" + recipientAcct.number, name: "Deposit — " + GP.customer(recipientAcct.customerId).name, type: "liability", debit: 0, credit: amount, currency }
        ]
      });
      GP.recordTx({
        type: "transfer_internal", channel: "Internal", customerId: recipientAcct.customerId,
        accountId: recipientAcct.id, direction: "in", amount, currency, fee: 0,
        status: "successful", fromBank: "Global Pilgrim Bank", fromAccount: account.number,
        toBank: "Global Pilgrim Bank", toAccount: recipientAcct.number,
        toName: GP.customer(recipientAcct.customerId).name, narration: "Inbound from " + customer.name,
        risk: "low", maker: customerId, checker: "SYSTEM", sessionId: tx.sessionId
      });
    }

    GP.notify("Transfer completed", GP.money(amount, currency) + " to " + toName + " · " + tx.ref);
    GP.audit(customerId, "TRANSFER", tx.ref + " · " + GP.money(amount, currency) + " → " + toBank + " / " + toAccount);
    GP.save(true);
    return tx;
  };

  GP.approveTx = function (id, checkerPin) {
    const tx = GP.tx(id);
    if (!tx) throw new Error("Transaction not found.");
    if (tx.status !== "pending") throw new Error("Transaction is not pending.");
    if (state.settings.makerChecker && tx.maker === (GP.session && GP.session.id)) {
      throw new Error("Maker–checker violation: you cannot approve a transaction you initiated.");
    }
    if (Number(tx.amount) >= state.settings.dualAuthThreshold && checkerPin !== state.admin.checkerPin) {
      throw new Error("Dual authorization failed: invalid checker PIN.");
    }
    const account = GP.account(tx.accountId);
    if (!account) throw new Error("Account not found.");

    if (tx.direction === "in") {
      GP.creditAccount(account, tx.amount, tx.narration + " — approved " + tx.ref, "ADM-001", { ref: tx.ref });
      if (tx.type === "activation") {
        const c = GP.customer(tx.customerId);
        if (c) { c.status = "active"; c.activationPaid = true; GP.accountsOf(c.id).forEach(a => { if (a.status === "pending") a.status = "active"; }); }
      }
    } else {
      GP.debitAccount(account, tx.amount, tx.narration + " — approved " + tx.ref, "ADM-001", { ref: tx.ref });
    }
    tx.status = "successful";
    tx.checker = "ADM-001";
    tx.approvedAt = GP.now();
    GP.audit("ADM-001", "TX_APPROVED", tx.ref + " · " + GP.money(tx.amount, tx.currency));
    GP.notify("Transaction approved", tx.ref + " · " + GP.money(tx.amount, tx.currency));
    GP.save(true);
    return tx;
  };

  GP.rejectTx = function (id, reason) {
    const tx = GP.tx(id);
    if (!tx) throw new Error("Transaction not found.");
    if (tx.status !== "pending") throw new Error("Transaction is not pending.");
    tx.status = "rejected";
    tx.checker = "ADM-001";
    tx.rejectionReason = reason || "Rejected by administrator";
    GP.audit("ADM-001", "TX_REJECTED", tx.ref + " · " + tx.rejectionReason);
    GP.notify("Transaction rejected", tx.ref + " · " + tx.rejectionReason);
    GP.save(true);
    return tx;
  };

  /* ------------------------------------------------------------------ */
  /* Auth                                                               */
  /* ------------------------------------------------------------------ */
  GP.session = null;

  GP.login = function (role, user, pass) {
    user = String(user || "").trim().toLowerCase();
    pass = String(pass || "");
    if (role === "admin") {
      const a = state.admin;
      const okUser = user === a.username.toLowerCase() || user === a.email.toLowerCase();
      if (!okUser || pass !== a.password) throw new Error("Invalid administrator credentials.");
      GP.session = { role: "admin", id: a.id, name: a.name, alias: a.alias, at: GP.now() };
      a.lastLogin = GP.now();
      state.sessions.unshift({ id: GP.uid("SES"), user: a.id, device: navigator.userAgent.includes("Mobile") ? "Mobile Browser" : "Desktop Browser", ip: "102.89.44.12", location: "Lagos, NG", at: GP.now(), current: true });
      state.sessions.forEach((s, i) => { if (i > 0) s.current = false; });
      GP.audit(a.id, "LOGIN", "Administrator signed in");
    } else {
      const c = state.customers.find(x =>
        x.email.toLowerCase() === user ||
        (GP.primaryAccount(x.id) && GP.primaryAccount(x.id).number === user) ||
        x.id.toLowerCase() === user
      );
      if (!c || c.password !== pass) throw new Error("Invalid customer credentials.");
      if (c.status === "frozen") throw new Error("This account is frozen. Contact the bank.");
      GP.session = { role: "customer", id: c.id, name: c.name, alias: c.alias, at: GP.now() };
      GP.audit(c.id, "LOGIN", "Customer signed in");
    }
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(GP.session)); } catch (e) {}
    GP.save(true);
    return GP.session;
  };

  GP.logout = function () {
    if (GP.session) GP.audit(GP.session.id, "LOGOUT", "Session terminated");
    GP.session = null;
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    GP.save(true);
    location.reload();
  };

  GP.restoreSession = function () {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (s.role === "admin" && s.id === state.admin.id) { GP.session = s; return s; }
      if (s.role === "customer" && GP.customer(s.id)) { GP.session = s; return s; }
    } catch (e) {}
    return null;
  };

  /* ------------------------------------------------------------------ */
  /* Modal / dialog                                                     */
  /* ------------------------------------------------------------------ */
  GP.dialog = function (opts) {
    const wrap = document.createElement("div");
    wrap.className = "modal open";
    wrap.style.zIndex = "500";
    wrap.innerHTML =
      '<div class="modal-card" style="width:min(' + (opts.wide ? "720px" : "480px") + ',100%)">' +
      '<button class="modal-close" data-close>✕</button>' +
      '<h3 style="font-family:var(--display);font-size:18px;margin-bottom:6px">' + GP.esc(opts.title || "") + "</h3>" +
      (opts.sub ? '<p class="small muted" style="margin-bottom:16px">' + GP.esc(opts.sub) + "</p>" : "") +
      '<div data-body>' + (opts.body || "") + "</div>" +
      '<div class="flex gap10 mt16" style="justify-content:flex-end" data-actions>' + (opts.actions || "") + "</div>" +
      "</div>";
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector("[data-close]").onclick = close;
    wrap.addEventListener("click", e => { if (e.target === wrap) close(); });
    wrap.closeDialog = close;
    return wrap;
  };

  GP.confirm = function (title, message, onYes, danger) {
    const d = GP.dialog({
      title,
      body: '<p class="small" style="color:var(--muted);line-height:1.7">' + GP.esc(message) + "</p>",
      actions: '<button class="btn btn-ghost btn-sm" data-no>Cancel</button><button class="btn ' + (danger ? "btn-danger" : "btn-gold") + ' btn-sm" data-yes>Confirm</button>'
    });
    d.querySelector("[data-no]").onclick = () => d.closeDialog();
    d.querySelector("[data-yes]").onclick = () => { d.closeDialog(); onYes(); };
  };

  /* ------------------------------------------------------------------ */
  /* Charts                                                             */
  /* ------------------------------------------------------------------ */
  GP.lineChart = function (canvas, series, opts) {
    if (!canvas) return;
    opts = opts || {};
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 500, h = rect.height || 220;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const pad = { l: 8, r: 8, t: 14, b: 20 };
    const all = series.flatMap(s => s.data);
    let min = Math.min.apply(null, all), max = Math.max.apply(null, all);
    if (min === max) { min -= 1; max += 1; }
    const range = max - min;
    min -= range * 0.12; max += range * 0.12;

    ctx.strokeStyle = "rgba(148,178,255,.10)";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (h - pad.t - pad.b) * (i / 4);
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
    }

    series.forEach(s => {
      const pts = s.data;
      if (!pts.length) return;
      const x = i => pad.l + (w - pad.l - pad.r) * (i / Math.max(1, pts.length - 1));
      const y = v => pad.t + (h - pad.t - pad.b) * (1 - (v - min) / (max - min));
      const grad = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
      grad.addColorStop(0, s.fill || "rgba(232,182,76,.28)");
      grad.addColorStop(1, "rgba(232,182,76,0)");
      ctx.beginPath();
      ctx.moveTo(x(0), y(pts[0]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(x(i), y(pts[i]));
      ctx.lineTo(x(pts.length - 1), h - pad.b);
      ctx.lineTo(x(0), h - pad.b);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x(0), y(pts[0]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(x(i), y(pts[i]));
      ctx.strokeStyle = s.color || "#e8b64c";
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.stroke();

      const lastX = x(pts.length - 1), lastY = y(pts[pts.length - 1]);
      ctx.beginPath(); ctx.arc(lastX, lastY, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = s.color || "#e8b64c"; ctx.fill();
      ctx.beginPath(); ctx.arc(lastX, lastY, 7, 0, Math.PI * 2);
      ctx.strokeStyle = (s.color || "#e8b64c") + "55"; ctx.lineWidth = 2; ctx.stroke();
    });
  };

  GP.donut = function (canvas, parts) {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || 180, h = rect.height || 180;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 10;
    const total = parts.reduce((s, p) => s + p.value, 0) || 1;
    let a = -Math.PI / 2;
    parts.forEach(p => {
      const ang = (p.value / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a, a + ang);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 14;
      ctx.lineCap = "butt";
      ctx.stroke();
      a += ang;
    });
    ctx.beginPath(); ctx.arc(cx, cy, r - 14, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(6,11,22,.9)"; ctx.fill();
    ctx.fillStyle = "#eaf1ff";
    ctx.font = "600 13px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("5 Ledgers", cx, cy + 4);
  };

  /* ------------------------------------------------------------------ */
  /* Navigation                                                         */
  /* ------------------------------------------------------------------ */
  const ADMIN_NAV = [
    { group: "Command" },
    { id: "overview", label: "Overview", icon: "◈" },
    { id: "terminal", label: "Live Terminal", icon: "⌁" },
    { id: "customers", label: "Customers", icon: "👥" },
    { id: "accounts", label: "Accounts", icon: "▤" },
    { group: "Money movement" },
    { id: "transactions", label: "Transactions", icon: "⇄" },
    { id: "transfers", label: "Transfers & NIP", icon: "⇢" },
    { id: "bulk", label: "Bulk Payments", icon: "☰" },
    { id: "settlement", label: "Settlement", icon: "⚖" },
    { group: "Finance" },
    { id: "ledger", label: "General Ledger", icon: "📒" },
    { id: "statements", label: "Financial Statements", icon: "📑" },
    { id: "trading", label: "Trading Desk", icon: "📈" },
    { id: "pnl", label: "Profit & Loss", icon: "％" },
    { group: "Institution" },
    { id: "central", label: "Central Banking", icon: "🏛" },
    { id: "institutions", label: "Institutions", icon: "🏦" },
    { id: "branches", label: "Branches", icon: "📍" },
    { id: "compliance", label: "Compliance", icon: "🛡" },
    { id: "audit", label: "Audit Trail", icon: "🧾" },
    { group: "Operations" },
    { id: "wallets", label: "Wallets & Mining", icon: "⛏" },
    { id: "cards", label: "Card Management", icon: "💳" },
    { id: "chat", label: "Live Chat", icon: "💬" },
    { id: "settings", label: "Settings", icon: "⚙" }
  ];

  const CUSTOMER_NAV = [
    { group: "Banking" },
    { id: "home", label: "My Dashboard", icon: "◈" },
    { id: "accounts", label: "Accounts", icon: "▤" },
    { id: "transfer", label: "Transfer", icon: "⇢" },
    { id: "transactions", label: "Transactions", icon: "⇄" },
    { id: "cards", label: "Cards", icon: "💳" },
    { group: "Wealth" },
    { id: "trading", label: "Trading", icon: "📈" },
    { id: "wallets", label: "Wallet Mining", icon: "⛏" },
    { id: "statements", label: "Statements", icon: "📑" },
    { group: "Account" },
    { id: "profile", label: "Profile & KYC", icon: "👤" },
    { id: "chat", label: "Support Chat", icon: "💬" },
    { id: "security", label: "Security", icon: "🛡" }
  ];

  GP.ADMIN_NAV = ADMIN_NAV;
  GP.CUSTOMER_NAV = CUSTOMER_NAV;
  GP.pages = {};
  GP.after = {};

  GP.currentPage = "overview";

  GP.navigate = function (page) {
    if (!GP.session) return;
    const nav = GP.session.role === "admin" ? ADMIN_NAV : CUSTOMER_NAV;
    if (!nav.some(n => n.id === page)) page = GP.session.role === "admin" ? "overview" : "home";
    GP.currentPage = page;
    if (GP.terminalStop) GP.terminalStop();
    GP.render();
    window.scrollTo(0, 0);
  };

  GP.pageMeta = function (page) {
    const nav = GP.session.role === "admin" ? ADMIN_NAV : CUSTOMER_NAV;
    const item = nav.find(n => n.id === page);
    const titles = {
      overview: "Command Center", terminal: "Live Network Terminal", customers: "Customer Management",
      accounts: "Account Management", transactions: "Transactions", transfers: "Transfers & NIP",
      bulk: "Bulk Payments", settlement: "Settlement & Clearing", ledger: "General Ledger",
      statements: "Financial Statements", trading: "Trading Desk", pnl: "Profit & Loss",
      central: "Central Banking", institutions: "Institution Registry", branches: "Branch Network",
      compliance: "Compliance & Fraud", audit: "Immutable Audit Trail", wallets: "Wallets & Mining",
      cards: "Card Management", chat: "Live Chat", settings: "Platform Settings",
      home: "My Dashboard", transfer: "Transfer Money", profile: "Profile & KYC", security: "Security Center"
    };
    return { label: item ? item.label : "Dashboard", title: titles[page] || (item ? item.label : "Dashboard") };
  };

  GP.buildSidebar = function () {
    const nav = GP.session.role === "admin" ? ADMIN_NAV : CUSTOMER_NAV;
    const pending = state.transactions.filter(t => t.status === "pending").length;
    let html = "";
    nav.forEach(n => {
      if (n.group) { html += '<div class="side-label">' + n.group + "</div>"; return; }
      const cnt = n.id === "transactions" && pending && GP.session.role === "admin" ? '<span class="cnt">' + pending + "</span>" : "";
      html += '<button class="side-item' + (GP.currentPage === n.id ? " active" : "") + '" data-page="' + n.id + '">' +
        '<span class="si">' + n.icon + "</span><span>" + n.label + "</span>" + cnt + "</button>";
    });
    $("#sideNav").innerHTML = html;
    $$("#sideNav .side-item").forEach(b => b.onclick = () => {
      GP.navigate(b.dataset.page);
      $("#sidebar").classList.remove("open");
    });
  };

  GP.render = function () {
    if (!GP.session) { showSite(); return; }
    $("#site").classList.add("hidden");
    $("#app").classList.remove("hidden");
    document.body.classList.remove("locked");

    const isAdmin = GP.session.role === "admin";
    const meta = GP.pageMeta(GP.currentPage);
    $("#pageTitle").textContent = meta.title;
    $("#crumb").textContent = (isAdmin ? "Administration" : "Global Pilgrim") + " / " + meta.label;
    $("#userName").textContent = isAdmin ? "Adegan95" : (GP.customer(GP.session.id) || {}).name || "Customer";
    $("#userRole").textContent = isAdmin ? "Super Admin" : "Customer";
    $("#userAvatar").textContent = isAdmin ? "OA" : ((GP.customer(GP.session.id) || {}).avatar || "GP");
    GP.buildSidebar();

    const renderer = GP.pages[GP.currentPage];
    const content = $("#content");
    if (renderer) {
      try {
        content.innerHTML = '<div class="page">' + renderer() + "</div>";
      } catch (err) {
        console.error(err);
        content.innerHTML = '<div class="page"><div class="card"><div class="card-title red">Page error</div><p class="small muted mt8">' + GP.esc(err.message) + "</p></div></div>";
      }
    } else {
      content.innerHTML = '<div class="page"><div class="card"><div class="card-title">Module under construction</div></div></div>';
    }
    if (GP.after[GP.currentPage]) {
      try { GP.after[GP.currentPage](); } catch (e) { console.warn("afterRender", e); }
    }
    bindChrome();
  };

  function bindChrome() {
    const menu = $("#menuBtn");
    if (menu) menu.onclick = () => $("#sidebar").classList.toggle("open");
    const logout = $("#logoutBtn");
    if (logout) logout.onclick = () => GP.confirm("Sign out", "End your secure session and return to the public site?", () => GP.logout());
    const chatBtn = $("#chatBtn");
    if (chatBtn) chatBtn.onclick = () => GP.navigate("chat");
    const notifBtn = $("#notifBtn");
    if (notifBtn) notifBtn.onclick = showNotifications;
  }

  function showNotifications() {
    const items = state.notifications.slice(0, 12);
    const body = items.length ? items.map(n =>
      '<div style="padding:10px 0;border-bottom:1px solid var(--line)"><b style="font-size:12.5px">' + GP.esc(n.title) + "</b>" +
      '<div class="tiny muted" style="margin-top:3px;line-height:1.5">' + GP.esc(n.detail) + "</div>" +
      '<div class="tiny" style="color:var(--muted-2);margin-top:3px">' + GP.fmtDate(n.at, true) + "</div></div>"
    ).join("") : '<div class="empty">No notifications.</div>';
    const d = GP.dialog({
      title: "Notifications",
      sub: "Alerts, approvals and system events",
      body: body,
      actions: '<button class="btn btn-ghost btn-sm" data-readall>Mark all read</button><button class="btn btn-gold btn-sm" data-close2>Close</button>'
    });
    d.querySelector("[data-readall]").onclick = () => { state.notifications.forEach(n => n.read = true); GP.save(); d.closeDialog(); GP.toast("All notifications marked read."); };
    d.querySelector("[data-close2]").onclick = () => d.closeDialog();
  }

  /* ------------------------------------------------------------------ */
  /* Public site                                                        */
  /* ------------------------------------------------------------------ */
  function showSite() {
    $("#site").classList.remove("hidden");
    $("#app").classList.add("hidden");
    document.body.classList.remove("locked");
  }

  function buildTicker() {
    const track = $("#tickerTrack");
    if (!track) return;
    const items = [
      { s: "PGC", p: state.trading.pgcPrice || 0.5, c: 1.2 },
      { s: "GPSC", p: 5, c: 0.4 },
      { s: "BTC/USD", p: 96420, c: 0.62 },
      { s: "XAU/USD", p: 2640.8, c: -0.18 },
      { s: "EUR/USD", p: 1.0862, c: 0.09 },
      { s: "GBP/USD", p: 1.2714, c: -0.12 },
      { s: "NAS100", p: 20850.4, c: 0.38 },
      { s: "USOIL", p: 71.42, c: 0.74 }
    ];
    const html = items.concat(items).map(i =>
      '<span class="ticker-item">' + i.s + " <b>" + (i.p < 10 ? i.p.toFixed(4) : i.p.toLocaleString("en-US", { maximumFractionDigits: 2 })) +
      '</b> <span class="' + (i.c >= 0 ? "green" : "red") + '">' + GP.pct(i.c) + "</span></span>"
    ).join("");
    track.innerHTML = html;
  }

  /* ------------------------------------------------------------------ */
  /* Global actions (delegated)                                         */
  /* ------------------------------------------------------------------ */
  GP.actions = {};

  GP.act = function (name, el, ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const fn = GP.actions[name];
    if (!fn) { console.warn("Unknown action", name); return; }
    try { fn(el, ev); }
    catch (err) { console.error(err); GP.toast(err.message || "Action failed", "err"); }
  };

  GP.actions.openAuth = function (el) {
    openAuth(el.dataset.openAuth || "customer");
  };
  GP.actions.navigate = function (el) { GP.navigate(el.dataset.page); };
  GP.actions.logout = function () { GP.confirm("Sign out", "End your secure session?", () => GP.logout()); };
  GP.actions.reset = function () {
    GP.confirm("Reset demo data", "This clears all local data and restores the seeded demonstration state. Continue?", () => GP.reset(), true);
  };
  GP.actions.print = function () { window.print(); };

  /* ------------------------------------------------------------------ */
  /* Auth UI                                                            */
  /* ------------------------------------------------------------------ */
  let authRole = "customer";
  let authMode = "login";

  function openAuth(role) {
    authRole = role === "admin" ? "admin" : "customer";
    authMode = role === "signup" ? "signup" : "login";
    const modal = $("#authModal");
    modal.classList.add("open");
    document.body.classList.add("locked");
    setAuthMode(authMode);
    setAuthRole(authRole);
    setTimeout(() => { const f = authMode === "signup" ? $("#suFirst") : $("#loginUser"); if (f) f.focus(); }, 120);
  }

  function closeAuth() {
    $("#authModal").classList.remove("open");
    document.body.classList.remove("locked");
  }

  function setAuthRole(role) {
    authRole = role;
    $$(".auth-tab").forEach(t => t.classList.toggle("active", t.dataset.authTab === role));
    $("#demoCreds").innerHTML = role === "admin"
      ? "Administrator demo — username <b>adegan95</b> · password <b>Adegan95@2026</b>"
      : "Customer demo — email <b>customer@pilgrim.bank</b> · password <b>Pilgrim@2026</b>";
    $("#authTitle").textContent = authMode === "signup" ? "Open your Pilgrim account" : role === "admin" ? "Administrator access" : "Welcome back";
    $("#authSub").textContent = authMode === "signup"
      ? "Create a multi-currency account in under a minute."
      : role === "admin" ? "Privileged access · MFA and audit logging enabled." : "Sign in to your Pilgrim banking workspace.";
  }

  function setAuthMode(mode) {
    authMode = mode;
    $("#loginForm").classList.toggle("hidden", mode !== "login");
    $("#signupForm").classList.toggle("hidden", mode !== "signup");
    $("#switchAuthMode").textContent = mode === "login" ? "New to Global Pilgrim? Open an account" : "Already have an account? Sign in";
    $("#authTitle").textContent = mode === "signup" ? "Open your Pilgrim account" : authRole === "admin" ? "Administrator access" : "Welcome back";
  }

  function initAuth() {
    $$("[data-open-auth]").forEach(b => b.onclick = e => { e.preventDefault(); openAuth(b.dataset.openAuth); });
    $("#authClose").onclick = closeAuth;
    $("#authModal").addEventListener("click", e => { if (e.target.id === "authModal") closeAuth(); });
    $$(".auth-tab").forEach(t => t.onclick = () => {
      setAuthRole(t.dataset.authTab);
      if (authMode === "signup" && t.dataset.authTab === "admin") setAuthMode("login");
    });
    $("#switchAuthMode").onclick = () => setAuthMode(authMode === "login" ? "signup" : "login");
    $$(".pw-toggle").forEach(b => b.onclick = () => {
      const inp = document.getElementById(b.dataset.pw);
      inp.type = inp.type === "password" ? "text" : "password";
      b.textContent = inp.type === "password" ? "SHOW" : "HIDE";
    });

    $("#loginForm").onsubmit = e => {
      e.preventDefault();
      const err = $("#loginError"); err.textContent = "";
      try {
        GP.login(authRole, $("#loginUser").value, $("#loginPass").value);
        closeAuth();
        GP.currentPage = authRole === "admin" ? "overview" : "home";
        GP.render();
        GP.toast("Signed in successfully.");
        if (authRole === "admin") setTimeout(showDashboardChooser, 450);
      } catch (ex) { err.textContent = ex.message; }
    };

    $("#signupForm").onsubmit = e => {
      e.preventDefault();
      const err = $("#signupError"); err.textContent = "";
      try {
        const first = $("#suFirst").value.trim();
        const last = $("#suLast").value.trim();
        const email = $("#suEmail").value.trim();
        const phone = $("#suPhone").value.trim();
        const bvn = $("#suBvn").value.trim();
        const nin = $("#suNin").value.trim();
        const cur = $("#suCur").value;
        const type = $("#suType").value;
        const pass = $("#suPass").value;
        if (!first || !last) throw new Error("Enter your first and last name.");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Enter a valid email address.");
        if (!/^\+?[0-9\s\-]{7,16}$/.test(phone)) throw new Error("Enter a valid phone number.");
        if (!/^\d{11}$/.test(bvn)) throw new Error("BVN must be exactly 11 digits.");
        if (!/^\d{11}$/.test(nin)) throw new Error("NIN must be exactly 11 digits.");
        if (pass.length < 8) throw new Error("Password must be at least 8 characters.");
        if (state.customers.some(c => c.email.toLowerCase() === email.toLowerCase())) throw new Error("An account with this email already exists.");
        const id = "CUS-" + (1000 + state.customers.length + 1);
        const customer = {
          id, firstName: first, lastName: last, name: first + " " + last,
          email, phone, bvn, nin, password: pass, type: "Individual", status: "pending",
          tier: 1, role: "customer", kyc: { bvn: true, nin: true, phone: true, id: false },
          activationPaid: false, address: "—", occupation: "—", createdAt: GP.now(),
          avatar: (first[0] + last[0]).toUpperCase()
        };
        state.customers.push(customer);
        const acc = {
          id: GP.uid("ACC"), number: acctNumber(1000000000 + state.accounts.length + 1),
          customerId: id, currency: cur, type: type, balance: 0, status: "pending",
          limit: cur === "NGN" ? 5000000 : 50000, openedAt: GP.now(), branch: "Lagos HQ"
        };
        state.accounts.push(acc);
        state.chats.push({ id: "CHT-" + id.slice(4), customerId: id, updatedAt: GP.now(), messages: [{ from: "admin", text: "Welcome to Global Pilgrim Bank. Your account " + acc.number + " has been created. Fund it from another bank to activate outbound transfers.", at: GP.now() }] });
        GP.audit(id, "CUSTOMER_ONBOARDED", customer.name + " · " + email + " · " + cur + " " + type);
        GP.notify("New customer registration", customer.name + " · " + cur + " " + type);
        GP.save(true);
        GP.login("customer", email, pass);
        closeAuth();
        GP.currentPage = "home";
        GP.render();
        GP.toast("Account created. Account number: " + acc.number, "ok");
        setTimeout(() => GP.toast("Activate your account with an inbound transfer from another bank to unlock outbound payments.", "warn"), 1200);
      } catch (ex) { err.textContent = ex.message; }
    };
  }

  function showDashboardChooser() {
    const modes = [
      { id: "general", icon: "◈", name: "General Command Center", desc: "All divisions, KPIs, approvals and live terminal." },
      { id: "central", icon: "🏛", name: "Central Banking", desc: "Institutions, supervision, reserves and stability." },
      { id: "commercial", icon: "🏦", name: "Commercial Banking", desc: "Customers, deposits, accounts and credit." },
      { id: "treasury", icon: "📈", name: "Treasury & Markets", desc: "Trading, settlement, liquidity and P&L." },
      { id: "compliance", icon: "🛡", name: "Compliance & Audit", desc: "Fraud, limits, audit trail and controls." }
    ];
    const body = '<div style="display:grid;gap:10px">' + modes.map(m =>
      '<button class="quick" style="text-align:left;padding:14px;display:flex;gap:12px;align-items:center" data-mode="' + m.id + '">' +
      '<span style="font-size:20px">' + m.icon + '</span><span><b style="display:block;font-size:12.5px;color:var(--text)">' + m.name + '</b>' +
      '<span style="font-size:11px;color:var(--muted)">' + m.desc + "</span></span></button>"
    ).join("") + "</div>";
    const d = GP.dialog({
      title: "Choose your dashboard",
      sub: "Select the operating view you want to use. You can switch at any time from the overview.",
      body, wide: true,
      actions: '<button class="btn btn-ghost btn-sm" data-skip>Use General</button>'
    });
    d.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => {
      state.settings.dashboardMode = b.dataset.mode;
      GP.save();
      d.closeDialog();
      GP.navigate(b.dataset.mode === "general" ? "overview" : b.dataset.mode === "central" ? "central" : b.dataset.mode === "commercial" ? "customers" : b.dataset.mode === "treasury" ? "trading" : "compliance");
      GP.toast("Dashboard set to " + b.querySelector("b").textContent + ".");
    });
    d.querySelector("[data-skip]").onclick = () => { d.closeDialog(); GP.navigate("overview"); };
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                               */
  /* ------------------------------------------------------------------ */
  function initLanding() {
    const y = $("#year"); if (y) y.textContent = new Date().getFullYear();
    const nt = $("#navToggle");
    if (nt) nt.onclick = () => $("#navLinks").classList.toggle("open");
    $$("#navLinks a").forEach(a => a.onclick = () => $("#navLinks").classList.remove("open"));
    buildTicker();
  }

  function initRobotPanel() {
    const panel = document.getElementById("pilgrim-ai-robot");
    if (!panel) return;
    const head = panel.querySelector("#pilgrim-header");
    if (head) head.addEventListener("click", () => panel.classList.toggle("collapsed"));
    panel.classList.add("collapsed");
  }

  function boot() {
    state = GP.load();
    initLanding();
    initAuth();
    GP.restoreSession();
    if (GP.session) {
      GP.currentPage = GP.session.role === "admin" ? "overview" : "home";
      GP.render();
    } else {
      showSite();
    }
    setTimeout(initRobotPanel, 400);
    setInterval(initRobotPanel, 3000);

    window.addEventListener("storage", e => {
      if (e.key === STORE_KEY && e.newValue) {
        try {
          state = JSON.parse(e.newValue);
          if (GP.session) GP.render();
        } catch (err) {}
      }
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        const modals = $$(".modal.open");
        if (modals.length) modals[modals.length - 1].remove();
        else if ($("#authModal").classList.contains("open")) closeAuth();
      }
    });

    console.log("%cGLOBAL PILGRIM UNIVERSAL BANKING", "color:#e8b64c;font-weight:bold;font-size:14px");
    console.log("v" + VERSION + " · Founder: Olawale Abdul-ganiyu Adeshina (Adegan95)");
  }

  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);

})();
