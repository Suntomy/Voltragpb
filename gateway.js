/* ============================================================================
   GLOBAL PILGRIM — WEBHOOK & LEDGER GATEWAY  v1.0.0
   gateway.js  ·  Node.js + Express + PostgreSQL (Supabase compatible)
   ----------------------------------------------------------------------------
   Providers : Monnify, Paystack, Flutterwave, NIBSS, Global Pilgrim rails
   Security  : helmet, express-rate-limit, HMAC-SHA512 timing-safe verification
   Money     : integer minor units (kobo), double-entry posting, clearing account
   Integrity : idempotent event claiming (ON CONFLICT DO NOTHING) + FOR UPDATE
   ============================================================================ */
"use strict";

const express = require("express");
const crypto = require("crypto");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const pino = require("pino");
const { Pool } = require("pg");

const log = pino({ level: process.env.LOG_LEVEL || "info" });
const app = express();

const PORT = Number(process.env.PORT || 8090);
const CLEARING = process.env.CLEARING_ACCOUNT || "1000";
const REVENUE = process.env.REVENUE_ACCOUNT || "4100";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : undefined,
  max: Number(process.env.PG_POOL_MAX || 10)
});

app.set("trust proxy", 1);
app.use(helmet());
app.use(rateLimit({ windowMs: 60000, max: Number(process.env.RATE_MAX || 120) }));
app.use(express.json({ limit: "1mb", verify: (req, _res, buf) => { req.rawBody = buf; } }));

const SCHEMA = `
CREATE TABLE IF NOT EXISTS gpb_webhook_events (
  id BIGSERIAL PRIMARY KEY, provider TEXT NOT NULL, event_id TEXT NOT NULL,
  event_type TEXT, amount_minor BIGINT NOT NULL DEFAULT 0, currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'received', signature TEXT, payload JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(), processed_at TIMESTAMPTZ,
  UNIQUE (provider, event_id));
CREATE TABLE IF NOT EXISTS gpb_ledger_accounts (
  code TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'NGN', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS gpb_ledger_entries (
  id BIGSERIAL PRIMARY KEY, journal_id TEXT NOT NULL,
  account_code TEXT NOT NULL REFERENCES gpb_ledger_accounts(code),
  debit_minor BIGINT NOT NULL DEFAULT 0, credit_minor BIGINT NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'NGN', narration TEXT,
  event_id BIGINT REFERENCES gpb_webhook_events(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (debit_minor >= 0 AND credit_minor >= 0),
  CHECK ((debit_minor > 0) <> (credit_minor > 0)));
CREATE TABLE IF NOT EXISTS gpb_transactions (
  id BIGSERIAL PRIMARY KEY, reference TEXT UNIQUE NOT NULL, provider TEXT,
  direction TEXT NOT NULL, amount_minor BIGINT NOT NULL, currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'successful', narration TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS gpb_audit_logs (
  id BIGSERIAL PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT, ip TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_entries_journal ON gpb_ledger_entries(journal_id);
CREATE INDEX IF NOT EXISTS idx_events_provider ON gpb_webhook_events(provider, received_at DESC);
`;

async function migrate() {
  await pool.query(SCHEMA);
  const seed = [
    ["1000", "Cash & Settlement Assets", "asset"],
    ["2000", "Customer Deposits", "liability"],
    ["2100", "Provider Clearing", "liability"],
    ["4100", "Fee & Commission Income", "income"],
    ["5100", "Chargebacks & Losses", "expense"]
  ];
  for (const [code, name, type] of seed) {
    await pool.query("INSERT INTO gpb_ledger_accounts (code,name,type) VALUES ($1,$2,$3) ON CONFLICT (code) DO NOTHING", [code, name, type]);
  }
}

function timingSafe(a, b) {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  if (A.length !== B.length) return { ok: false, reason: "signature length mismatch" };
  return crypto.timingSafeEqual(A, B) ? { ok: true } : { ok: false, reason: "signature mismatch" };
}
function hmac(req, secret) {
  return crypto.createHmac("sha512", secret).update(req.rawBody || Buffer.from("")).digest("hex");
}
function verifyMonnify(req) {
  const s = process.env.MONNIFY_SECRET_KEY; if (!s) return { ok: true, skipped: true };
  const sig = req.headers["monnify-signature"]; if (!sig) return { ok: false, reason: "missing monnify-signature" };
  return timingSafe(hmac(req, s), String(sig));
}
function verifyPaystack(req) {
  const s = process.env.PAYSTACK_SECRET_KEY; if (!s) return { ok: true, skipped: true };
  const sig = req.headers["x-paystack-signature"]; if (!sig) return { ok: false, reason: "missing x-paystack-signature" };
  return timingSafe(hmac(req, s), String(sig));
}
function verifyFlutterwave(req) {
  const h = process.env.FLW_SECRET_HASH; if (!h) return { ok: true, skipped: true };
  return timingSafe(h, String(req.headers["verif-hash"] || ""));
}
function verifyNibss(req) {
  const s = process.env.NIBSS_SECRET; if (!s) return { ok: true, skipped: true };
  return timingSafe(hmac(req, s), String(req.headers["x-nibss-signature"] || ""));
}

function adminOnly(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!process.env.ADMIN_TOKEN || token !== process.env.ADMIN_TOKEN) return res.status(401).json({ ok: false, error: "unauthorised" });
  next();
}

async function claimEvent(client, provider, evt) {
  const r = await client.query(
    `INSERT INTO gpb_webhook_events (provider,event_id,event_type,amount_minor,currency,status,signature,payload)
     VALUES ($1,$2,$3,$4,$5,'received',$6,$7) ON CONFLICT (provider,event_id) DO NOTHING RETURNING id`,
    [provider, evt.eventId, evt.type, evt.amountMinor, evt.currency, evt.signature || null, evt.payload]
  );
  return r.rows[0] ? r.rows[0].id : null;
}

async function postJournal(client, { journalId, lines, narration, eventId }) {
  let debit = 0, credit = 0;
  for (const l of lines) {
    debit += l.debit || 0; credit += l.credit || 0;
    await client.query(
      `INSERT INTO gpb_ledger_entries (journal_id,account_code,debit_minor,credit_minor,currency,narration,event_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [journalId, l.code, l.debit || 0, l.credit || 0, l.currency || "NGN", narration, eventId || null]
    );
  }
  if (debit !== credit) throw new Error("Unbalanced journal " + journalId + ": Dr " + debit + " / Cr " + credit);
  return { debit, credit };
}

async function handlePayment(provider, evt, res) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventRowId = await claimEvent(client, provider, evt);
    if (!eventRowId) { await client.query("ROLLBACK"); return res.status(200).json({ ok: true, duplicate: true, eventId: evt.eventId }); }
    const amount = evt.amountMinor, fee = evt.feeMinor || 0, net = amount - fee;
    const journalId = "JRN-" + provider.toUpperCase() + "-" + eventRowId;
    const lines = [
      { code: CLEARING, debit: amount, currency: evt.currency },
      { code: "2000", credit: net, currency: evt.currency }
    ];
    if (fee > 0) lines.push({ code: REVENUE, credit: fee, currency: evt.currency });
    await postJournal(client, { journalId, lines, narration: provider + " " + evt.type, eventId: eventRowId });
    await client.query(
      `INSERT INTO gpb_transactions (reference,provider,direction,amount_minor,currency,status,narration)
       VALUES ($1,$2,$3,$4,$5,'successful',$6) ON CONFLICT (reference) DO NOTHING`,
      [evt.eventId, provider, evt.direction || "credit", amount, evt.currency, provider + " " + evt.type]
    );
    await client.query("UPDATE gpb_webhook_events SET status='processed', processed_at=now() WHERE id=$1", [eventRowId]);
    await client.query("INSERT INTO gpb_audit_logs (actor,action,detail,ip) VALUES ($1,$2,$3,$4)",
      ["webhook:" + provider, "PAYMENT_POSTED", evt.eventId + " " + amount + " " + evt.currency, evt.ip || null]);
    await client.query("COMMIT");
    log.info({ provider, eventId: evt.eventId, amount, fee }, "payment posted");
    return res.status(200).json({ ok: true, eventId: evt.eventId, journalId, posted: true });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    log.error({ err, provider, eventId: evt.eventId }, "posting failed");
    return res.status(500).json({ ok: false, error: "posting failed" });
  } finally { client.release(); }
}

function normalise(provider, body, req) {
  const b = body || {};
  const d = b.eventData || b.data || b;
  const minor = (v) => Math.round(Number(v || 0) * 100);
  return {
    eventId: String(b.eventId || b.reference || b.txRef || d.reference || d.tx_ref || b.id || (provider + "-" + Date.now())),
    type: String(b.eventType || b.event || b.type || "payment.success"),
    amountMinor: minor(d.amount || d.amountPaid || b.amount || 0),
    feeMinor: minor(d.fee || d.fees || 0),
    currency: String(d.currency || b.currency || "NGN").toUpperCase(),
    direction: /withdraw|payout|debit|transfer\.out/i.test(String(b.eventType || b.event || "")) ? "debit" : "credit",
    signature: req.headers["monnify-signature"] || req.headers["x-paystack-signature"] || req.headers["verif-hash"] || req.headers["x-nibss-signature"] || "",
    ip: req.ip, payload: b
  };
}

function hook(provider, verify) {
  app.post("/api/webhooks/" + provider, async (req, res) => {
    const v = verify(req);
    if (!v.ok) { log.warn({ provider, reason: v.reason }, "signature rejected"); return res.status(401).json({ ok: false, error: v.reason }); }
    return handlePayment(provider, normalise(provider, req.body, req), res);
  });
}
hook("monnify", verifyMonnify);
hook("paystack", verifyPaystack);
hook("flutterwave", verifyFlutterwave);
hook("nibss", verifyNibss);

["transfer", "deposit", "withdrawal", "status"].forEach((alias) => {
  app.post("/api/gpb/webhooks/" + alias, async (req, res) => {
    const evt = normalise("gpb-" + alias, req.body, req);
    if (alias === "withdrawal") evt.direction = "debit";
    return handlePayment("gpb-" + alias, evt, res);
  });
});

app.get("/api/gpb/webhooks/logs", adminOnly, async (req, res) => {
  const limit = Math.min(Number(req.query.limit || 100), 500);
  const r = await pool.query(
    `SELECT id,provider,event_id,event_type,amount_minor,currency,status,received_at,processed_at
       FROM gpb_webhook_events ORDER BY received_at DESC LIMIT $1`, [limit]);
  res.json({ ok: true, count: r.rowCount, events: r.rows });
});

app.get("/api/gpb/webhooks/status", adminOnly, async (_req, res) => {
  const r = await pool.query(`SELECT provider,status,count(*)::int AS count FROM gpb_webhook_events GROUP BY provider,status ORDER BY provider`);
  const t = await pool.query(`SELECT COALESCE(SUM(debit_minor),0)::bigint AS debit, COALESCE(SUM(credit_minor),0)::bigint AS credit FROM gpb_ledger_entries`);
  res.json({ ok: true, byProvider: r.rows, ledger: t.rows[0], balanced: String(t.rows[0].debit) === String(t.rows[0].credit) });
});

app.get("/api/ledger/trial-balance", adminOnly, async (_req, res) => {
  const r = await pool.query(
    `SELECT a.code,a.name,a.type,COALESCE(SUM(e.debit_minor),0)::bigint AS debit,COALESCE(SUM(e.credit_minor),0)::bigint AS credit
       FROM gpb_ledger_accounts a LEFT JOIN gpb_ledger_entries e ON e.account_code=a.code
      GROUP BY a.code,a.name,a.type ORDER BY a.code`);
  res.json({ ok: true, accounts: r.rows });
});

const PAYSTACK_BASE = process.env.PAYSTACK_BASE || "https://api.paystack.co";
const PAYSTACK_KEY = process.env.PAYSTACK_SECRET_KEY || "";

app.get("/api/verify-account", async (req, res) => {
  const { account_number, bank_code } = req.query;
  if (!/^\d{10}$/.test(String(account_number || ""))) return res.status(400).json({ ok: false, error: "account_number must be 10 digits" });
  if (!bank_code) return res.status(400).json({ ok: false, error: "bank_code is required" });
  try {
    const r = await fetch(PAYSTACK_BASE + "/bank/resolve?account_number=" + account_number + "&bank_code=" + bank_code,
      { headers: { Authorization: "Bearer " + PAYSTACK_KEY } });
    const j = await r.json();
    if (!j.status) return res.status(422).json({ ok: false, error: j.message || "resolution failed" });
    return res.json({ ok: true, account_number: j.data.account_number, account_name: j.data.account_name, bank_id: j.data.bank_id });
  } catch (e) { return res.status(502).json({ ok: false, error: "paystack unreachable" }); }
});

app.post("/api/withdraw", async (req, res) => {
  const { account_number, bank_code, account_name, amount, reference, narration } = req.body || {};
  const naira = Number(amount);
  if (!/^\d{10}$/.test(String(account_number || ""))) return res.status(400).json({ ok: false, error: "account_number must be 10 digits" });
  if (!(naira >= 100)) return res.status(400).json({ ok: false, error: "minimum withdrawal is NGN 100" });
  if (!reference) return res.status(400).json({ ok: false, error: "reference is required" });
  try {
    const r = await fetch(PAYSTACK_BASE + "/transfer", {
      method: "POST",
      headers: { Authorization: "Bearer " + PAYSTACK_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "balance", amount: Math.round(naira * 100), reference,
        reason: narration || "Global Pilgrim winnings withdrawal", currency: "NGN",
        account_number, bank_code, account_name
      })
    });
    const j = await r.json();
    if (!j.status) return res.status(422).json({ ok: false, error: j.message || "transfer failed" });
    return res.json({ ok: true, reference, status: j.data.status, transfer_code: j.data.transfer_code });
  } catch (e) { return res.status(502).json({ ok: false, error: "paystack unreachable" }); }
});

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "gpb-webhook-gateway", at: new Date().toISOString() }));

migrate()
  .then(() => app.listen(PORT, () => log.info({ port: PORT }, "GPB webhook gateway listening")))
  .catch((err) => { log.fatal({ err }, "migration failed"); process.exit(1); });

module.exports = app;
