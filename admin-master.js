/* ============================================================================
   GLOBAL PILGRIM — admin-master.js
   Corporate registration particulars + the Master Administrator console link.
   Registered entity: Global Pilgrim Bank Plc
     Certificate of incorporation : BN-99-88-27364-GP
     Incorporated                 : October 2023
     Tax identification number    : 22203477001
     Tax identification number 2  : 2510909707826
   ========================================================================== */
(function () {
  "use strict";
  var GP = window.GP;
  if (!GP || !GP.ui) return;

  var U = GP.ui, esc = GP.esc;

  var CORPORATE = {
    entity: "Global Pilgrim Bank Plc",
    rc: "BN-99-88-27364-GP",
    incorporated: "October 2023",
    taxId: "22203477001",
    taxId2: "2510909707826",
    founder: "Olawale Abdul-ganiyu Adeshina",
    alias: "Adegan95",
    console: "admin.html"
  };
  GP.CORPORATE = CORPORATE;

  function rows() {
    return [
      ["Registered entity", CORPORATE.entity],
      ["Certificate of incorporation", CORPORATE.rc],
      ["Date of incorporation", CORPORATE.incorporated],
      ["Tax identification number", CORPORATE.taxId],
      ["Tax identification number 2", CORPORATE.taxId2],
      ["Founder & Chairman", CORPORATE.founder + " (" + CORPORATE.alias + ")"]
    ];
  }

  /* ---------------------------------------------------------------- */
  /* Corporate card                                                    */
  /* ---------------------------------------------------------------- */
  function corporateCard() {
    var body = rows().map(function (r) {
      return '<div style="display:flex;justify-content:space-between;gap:14px;padding:7px 0;border-bottom:1px solid var(--line)">' +
        '<span class="tiny muted">' + esc(r[0]) + "</span>" +
        '<b style="font-family:var(--mono);font-size:11.5px;text-align:right">' + esc(r[1]) + "</b></div>";
    }).join("");
    return '<div class="card"><div class="card-head"><div><div class="card-title">Corporate registration</div>' +
      '<div class="card-sub">Statutory particulars of the registered institution</div></div>' +
      '<span class="badge gold">VERIFIED</span></div>' +
      '<div style="padding:6px 16px 14px">' + body +
      '<div class="flex gap6" style="margin-top:14px;flex-wrap:wrap">' +
      '<a class="btn btn-gold btn-sm" href="' + CORPORATE.console + '" target="_blank" rel="noopener">Open Master Administrator \u2197</a>' +
      '<button class="btn btn-ghost btn-sm" data-act="navigate" data-page="masteradmin">Corporate file</button>' +
      "</div></div></div>";
  }

  /* ---------------------------------------------------------------- */
  /* Dedicated page                                                    */
  /* ---------------------------------------------------------------- */
  GP.pages.masteradmin = function () {
    var st = GP.state();
    var settings = (st && st.settings) || {};
    return U.head("Master Administrator", "Statutory registration particulars and the restricted control centre.",
      '<a class="btn btn-gold btn-sm" href="' + CORPORATE.console + '" target="_blank" rel="noopener">Launch console \u2197</a>') +
      '<div class="kpi-grid">' +
      U.kpi("Certificate of incorporation", CORPORATE.rc, "Registered " + CORPORATE.incorporated, "gold") +
      U.kpi("Tax identification number", CORPORATE.taxId, "Primary TIN on record") +
      U.kpi("Tax identification number 2", CORPORATE.taxId2, "Secondary registration reference") +
      U.kpi("Institution", settings.bankName || CORPORATE.entity, "SWIFT " + (settings.swift || "GPBKNGLA") + " \u00b7 code " + (settings.code || "999001"), "emerald") +
      "</div>" +
      '<div class="dash-grid">' +
      corporateCard() +
      '<div class="card"><div class="card-head"><div><div class="card-title">Master Administrator console</div>' +
      '<div class="card-sub">Separate hardened surface for privileged operations</div></div></div>' +
      '<div style="padding:14px 16px">' +
      '<p class="tiny muted" style="line-height:1.7;margin:0 0 12px">The console operates on its own session and reads the live ledger. It covers incoming payments, outgoing transfers with maker\u2013checker approval, customer accounts, the bank directory, API connections, ledger inspection, webhook events and the administrator audit trail.</p>' +
      '<div class="flex gap6" style="flex-wrap:wrap">' +
      '<a class="btn btn-gold btn-sm" href="' + CORPORATE.console + '" target="_blank" rel="noopener">Open in new tab \u2197</a>' +
      '<a class="btn btn-ghost btn-sm" href="' + CORPORATE.console + '">Open here</a>' +
      "</div>" +
      '<div class="tiny muted" style="margin-top:14px;line-height:1.7">Access is restricted to the administrator account. Every sign-in and every approval is written to the audit trail.</div>' +
      "</div></div>" +
      "</div>" +
      '<div class="card"><div class="card-head"><div><div class="card-title">Licensing position</div>' +
      '<div class="card-sub">Disclosure</div></div></div><div style="padding:14px 16px">' +
      '<p class="tiny muted" style="line-height:1.8;margin:0">Global Pilgrim Bank Plc is registered under certificate of incorporation <b>' + esc(CORPORATE.rc) +
      "</b> (October 2023), Tax ID <b>" + esc(CORPORATE.taxId) + "</b> and Tax ID 2 <b>" + esc(CORPORATE.taxId2) +
      "</b>. This software platform provides banking operations, ledger and payment-rail tooling only. It does not itself grant a banking licence, and regulated activity requires the applicable licence from the Central Bank of Nigeria and the relevant securities regulators.</p>" +
      "</div></div>";
  };

  /* ---------------------------------------------------------------- */
  /* Inject the card into the admin overview                           */
  /* ---------------------------------------------------------------- */
  var originalOverview = GP.pages.overview;
  if (typeof originalOverview === "function") {
    GP.pages.overview = function () {
      var html = originalOverview.apply(this, arguments);
      var open = html.indexOf("kpi-grid");
      if (open === -1) return html + corporateCard();
      var depth = 0, end = -1;
      for (var i = open; i < html.length; i++) {
        if (html.substr(i, 4) === "<div") depth++;
        else if (html.substr(i, 6) === "</div>") {
          depth--;
          if (depth === 0) { end = i + 6; break; }
        }
      }
      if (end === -1) return html + corporateCard();
      return html.slice(0, end) + corporateCard() + html.slice(end);
    };
  }

  /* ---------------------------------------------------------------- */
  /* Navigation                                                        */
  /* ---------------------------------------------------------------- */
  function injectNav() {
    var nav = GP.ADMIN_NAV;
    if (!nav) return;
    var exists = nav.some(function (n) { return n && n.id === "masteradmin"; });
    if (exists) return;
    var at = -1;
    nav.forEach(function (n, i) { if (n && n.id === "overview") at = i; });
    var item = { id: "masteradmin", label: "Master Administrator", icon: "\ud83c\udfdb" };
    if (at >= 0) nav.splice(at + 1, 0, item);
    else nav.push(item);
  }

  injectNav();

  /* ---------------------------------------------------------------- */
  /* Persist the corporate record into platform state                  */
  /* ---------------------------------------------------------------- */
  function persist() {
    try {
      var st = GP.state();
      if (!st) return;
      st.corporate = {
        entity: CORPORATE.entity, rc: CORPORATE.rc, incorporated: CORPORATE.incorporated,
        taxId: CORPORATE.taxId, taxId2: CORPORATE.taxId2,
        founder: CORPORATE.founder, alias: CORPORATE.alias
      };
      if (st.settings) {
        st.settings.rcNumber = CORPORATE.rc;
        st.settings.incorporated = CORPORATE.incorporated;
        st.settings.taxId = CORPORATE.taxId;
        st.settings.taxId2 = CORPORATE.taxId2;
      }
      if (typeof GP.save === "function") GP.save();
    } catch (e) {}
  }
  persist();

  window.GPMasterAdmin = { corporate: CORPORATE, injectNav: injectNav, persist: persist };
})();
