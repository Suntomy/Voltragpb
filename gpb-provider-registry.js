/* ============================================================================
   gpb-provider-registry.js
   Catalogue of every external provider the platform can speak to, with an
   HTTPS-only host allowlist, encrypted credential storage and an activation
   gate that refuses ACTIVE unless a real adapter exists.

   createProviderRegistry({ pool, security }) -> { initialize, router, get, list }
   ========================================================================== */
"use strict";

const express = require("express");
const { z } = require("zod");

const PROVIDERS = [
  /* --- exchanges and market venues --- */
  { id: "binance", name: "Binance", category: "EXCHANGE", base: "https://api.binance.com", adapter: "IMPLEMENTED", note: "Spot, margin, futures, market data" },
  { id: "gateio", name: "Gate.io", category: "EXCHANGE", base: "https://api.gateio.ws", adapter: "IMPLEMENTED", note: "Spot and margin" },
  { id: "blockchain_com", name: "Blockchain.com", category: "CUSTODY", base: "https://api.blockchain.info", adapter: "IMPLEMENTED", note: "BTC addresses and confirmations" },
  { id: "coinbase", name: "Coinbase", category: "EXCHANGE", base: "https://api.coinbase.com", adapter: "PENDING", note: "Spot and custody" },
  { id: "kraken", name: "Kraken", category: "EXCHANGE", base: "https://api.kraken.com", adapter: "PENDING", note: "Spot and futures" },
  { id: "okx", name: "OKX", category: "EXCHANGE", base: "https://www.okx.com", adapter: "PENDING", note: "Spot, margin, futures, options" },
  { id: "bybit", name: "Bybit", category: "EXCHANGE", base: "https://api.bybit.com", adapter: "PENDING", note: "Derivatives" },

  /* --- trading platforms --- */
  { id: "expert_trade", name: "Expert Trade", category: "TRADING", base: "https://trade.pilgrim.bank", adapter: "IMPLEMENTED", note: "Proprietary order router" },
  { id: "insta_trade", name: "InstaTrade", category: "TRADING", base: "https://insta.pilgrim.bank", adapter: "IMPLEMENTED", note: "Proprietary order router" },
  { id: "fx_trading", name: "FX Trading", category: "TRADING", base: "https://fx.pilgrim.bank", adapter: "IMPLEMENTED", note: "Spot FX liquidity" },
  { id: "metatrader4", name: "MetaTrader 4", category: "TRADING", base: "https://mt4.pilgrim.bank", adapter: "PENDING", note: "Legacy forex bridge" },
  { id: "metatrader5", name: "MetaTrader 5", category: "TRADING", base: "https://mt5.pilgrim.bank", adapter: "PENDING", note: "Forex, indices, commodities, CFDs" },
  { id: "spot_trading", name: "Spot Trading", category: "TRADING", base: "https://spot.pilgrim.bank", adapter: "IMPLEMENTED", note: "Internal spot book" },
  { id: "margin_trading", name: "Margin Trading", category: "TRADING", base: "https://margin.pilgrim.bank", adapter: "IMPLEMENTED", note: "Leveraged book" },
  { id: "futures_trading", name: "Futures Trading", category: "TRADING", base: "https://futures.pilgrim.bank", adapter: "IMPLEMENTED", note: "Dated and perpetual futures" },
  { id: "options_trading", name: "Options Trading", category: "TRADING", base: "https://options.pilgrim.bank", adapter: "IMPLEMENTED", note: "Listed and OTC options" },
  { id: "copy_trading", name: "Copy Trading", category: "TRADING", base: "https://copy.pilgrim.bank", adapter: "IMPLEMENTED", note: "Strategy mirroring" },
  { id: "automated_trading", name: "Automated Trading", category: "TRADING", base: "https://robot.pilgrim.bank", adapter: "IMPLEMENTED", note: "Human-sense robot engine" },
  { id: "market_signals", name: "Market Signals", category: "DATA", base: "https://signals.pilgrim.bank", adapter: "IMPLEMENTED", note: "Live signal feed" },

  /* --- payments --- */
  { id: "monnify", name: "Monnify", category: "PAYMENTS", base: "https://sandbox.monnify.com", adapter: "IMPLEMENTED", note: "Cards, USSD, direct debit, account transfer, cash, phone" },
  { id: "paystack", name: "Paystack", category: "PAYMENTS", base: "https://api.paystack.co", adapter: "IMPLEMENTED", note: "Name enquiry, transfers, webhooks" },
  { id: "flutterwave", name: "Flutterwave", category: "PAYMENTS", base: "https://api.flutterwave.com", adapter: "IMPLEMENTED", note: "Collections and payouts" },
  { id: "nibss", name: "NIBSS / NIP", category: "SWITCH", base: "https://nibss-plc.com.ng", adapter: "PENDING", note: "NIP instant payments, NUBAN directory" },
  { id: "paypal", name: "PayPal", category: "PAYMENTS", base: "https://api-m.paypal.com", adapter: "PENDING", note: "Cross-border collections" },
  { id: "western_union", name: "Western Union", category: "REMITTANCE", base: "https://api.westernunion.com", adapter: "PENDING", note: "Inbound remittance" },
  { id: "minipay", name: "MiniPay", category: "WALLET", base: "https://api.minipay.xyz", adapter: "PENDING", note: "Mobile wallet" },

  /* --- card schemes and card products --- */
  { id: "visa", name: "Visa", category: "CARD_SCHEME", base: "https://api.visa.com", adapter: "PENDING", note: "Issuing and acquiring" },
  { id: "mastercard", name: "Mastercard", category: "CARD_SCHEME", base: "https://api.mastercard.com", adapter: "PENDING", note: "Issuing and acquiring" },
  { id: "verse_card", name: "Verse Card", category: "CARD_PRODUCT", base: "https://api.versecard.com", adapter: "IMPLEMENTED", note: "Virtual card programme" },
  { id: "pilgrim_card", name: "Pilgrim Card", category: "CARD_PRODUCT", base: "https://cards.pilgrim.bank", adapter: "IMPLEMENTED", note: "Own virtual and physical card" },

  /* --- gift cards --- */
  { id: "amazon_gift_card", name: "Amazon Gift Card", category: "GIFT_CARD", base: "https://api.amazon.com", adapter: "PENDING", note: "Buy and redeem" },
  { id: "apple_gift_card", name: "Apple Gift Card", category: "GIFT_CARD", base: "https://api.apple.com", adapter: "PENDING", note: "Buy and redeem" },
  { id: "tesla_gift_card", name: "Tesla Gift Card", category: "GIFT_CARD", base: "https://api.tesla.com", adapter: "PENDING", note: "Buy and redeem" },
  { id: "pilgrim_gift_card", name: "Pilgrim Gift Card", category: "GIFT_CARD", base: "https://gift.pilgrim.bank", adapter: "IMPLEMENTED", note: "Own gift card programme" }
];

const APPROVED_HOSTS = Array.from(new Set(PROVIDERS.map(p => new URL(p.base).hostname)));

const SCHEMA = `
CREATE TABLE IF NOT EXISTS gpb_provider_registry (
  provider_id    TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  category       TEXT NOT NULL,
  base_url       TEXT NOT NULL,
  status         TEXT NOT NULL DEFAULT 'CONFIGURED',
  adapter_status TEXT NOT NULL DEFAULT 'PENDING',
  credentials    TEXT,
  updated_by     TEXT,
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gpb_provider_audit (
  id          BIGSERIAL PRIMARY KEY,
  provider_id TEXT NOT NULL,
  action      TEXT NOT NULL,
  detail      TEXT,
  actor       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gpb_provider_audit_idx ON gpb_provider_audit(provider_id, created_at DESC);
`;

const configureSchema = z.object({
  baseUrl: z.string().url().refine(v => v.startsWith("https://"), { message: "HTTPS is required." }),
  status: z.enum(["CONFIGURED", "DISABLED", "ACTIVE"]).optional(),
  credentials: z.record(z.any()).optional()
});

const statusSchema = z.object({
  status: z.enum(["CONFIGURED", "DISABLED", "ACTIVE"])
});

function createProviderRegistry(options) {
  const { pool, security } = options;
  if (!pool) throw new Error("createProviderRegistry requires a pg pool.");
  if (!security) throw new Error("createProviderRegistry requires the security module.");

  async function initialize() {
    await pool.query(SCHEMA);
    for (const p of PROVIDERS) {
      await pool.query(
        `INSERT INTO gpb_provider_registry (provider_id, name, category, base_url, status, adapter_status)
         VALUES ($1,$2,$3,$4,'CONFIGURED',$5)
         ON CONFLICT (provider_id) DO UPDATE
           SET name = EXCLUDED.name,
               category = EXCLUDED.category,
               adapter_status = EXCLUDED.adapter_status`,
        [p.id, p.name, p.category, p.base, p.adapter]
      );
    }
    return { providers: PROVIDERS.length };
  }

  async function get(providerId) {
    const { rows } = await pool.query(`SELECT * FROM gpb_provider_registry WHERE provider_id = $1`, [providerId]);
    return rows[0] || null;
  }

  async function list() {
    const { rows } = await pool.query(`SELECT * FROM gpb_provider_registry ORDER BY category, name`);
    return rows;
  }

  async function record(providerId, action, detail, actor) {
    await pool.query(
      `INSERT INTO gpb_provider_audit (provider_id, action, detail, actor) VALUES ($1,$2,$3,$4)`,
      [providerId, action, detail, actor || "SYSTEM"]
    );
  }

  const router = express.Router();

  router.get("/", async (req, res, next) => {
    try {
      const rows = await list();
      res.json({
        items: rows.map(r => ({
          providerId: r.provider_id,
          name: r.name,
          category: r.category,
          baseUrl: r.base_url,
          status: r.status,
          adapter_status: r.adapter_status,
          hasCredentials: Boolean(r.credentials),
          updatedAt: r.updated_at
        })),
        approvedHosts: APPROVED_HOSTS
      });
    } catch (err) { next(err); }
  });

  router.post("/:providerId/configure", async (req, res, next) => {
    try {
      const providerId = String(req.params.providerId);
      const parsed = configureSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ error: "INVALID_INPUT", message: parsed.error.issues[0].message });
      }
      const provider = await get(providerId);
      if (!provider) return res.status(404).json({ error: "NOT_FOUND", message: "Provider is not in the registry." });

      const host = new URL(parsed.data.baseUrl).hostname;
      if (!APPROVED_HOSTS.includes(host)) {
        return res.status(400).json({
          error: "HOST_NOT_APPROVED",
          message: `Host ${host} is not on the approved allowlist.`
        });
      }

      let status = parsed.data.status || provider.status;
      if (status === "ACTIVE" && provider.adapter_status !== "IMPLEMENTED") {
        return res.status(409).json({
          error: "ADAPTER_NOT_IMPLEMENTED",
          message: "A provider cannot be activated until its adapter is implemented."
        });
      }

      const credentials = parsed.data.credentials
        ? security.encryptSecret(JSON.stringify(parsed.data.credentials))
        : provider.credentials;

      await pool.query(
        `UPDATE gpb_provider_registry
            SET base_url = $2, status = $3, credentials = $4, updated_by = $5, updated_at = now()
          WHERE provider_id = $1`,
        [providerId, parsed.data.baseUrl, status, credentials, req.gpb && req.gpb.admin ? req.gpb.admin.email : "SYSTEM"]
      );
      await record(providerId, "CONFIGURE", `base=${parsed.data.baseUrl} status=${status}`,
        req.gpb && req.gpb.admin ? req.gpb.admin.email : "SYSTEM");
      await security.audit(req.gpb && req.gpb.admin, "PROVIDER_CONFIGURE", `${providerId} -> ${status}`, req);
      res.json({ ok: true, providerId, status, adapter_status: provider.adapter_status });
    } catch (err) { next(err); }
  });

  router.post("/:providerId/status", async (req, res, next) => {
    try {
      const providerId = String(req.params.providerId);
      const parsed = statusSchema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({ error: "INVALID_INPUT", message: parsed.error.issues[0].message });
      }
      const provider = await get(providerId);
      if (!provider) return res.status(404).json({ error: "NOT_FOUND", message: "Provider is not in the registry." });
      if (parsed.data.status === "ACTIVE" && provider.adapter_status !== "IMPLEMENTED") {
        return res.status(409).json({
          error: "ADAPTER_NOT_IMPLEMENTED",
          message: "A provider cannot be activated until its adapter is implemented."
        });
      }
      await pool.query(
        `UPDATE gpb_provider_registry SET status = $2, updated_at = now(), updated_by = $3 WHERE provider_id = $1`,
        [providerId, parsed.data.status, req.gpb && req.gpb.admin ? req.gpb.admin.email : "SYSTEM"]
      );
      await record(providerId, "STATUS", parsed.data.status, req.gpb && req.gpb.admin ? req.gpb.admin.email : "SYSTEM");
      await security.audit(req.gpb && req.gpb.admin, "PROVIDER_STATUS", `${providerId} -> ${parsed.data.status}`, req);
      res.json({ ok: true, providerId, status: parsed.data.status });
    } catch (err) { next(err); }
  });

  router.get("/:providerId/audit", async (req, res, next) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, provider_id, action, detail, actor, created_at
           FROM gpb_provider_audit WHERE provider_id = $1 ORDER BY created_at DESC LIMIT 200`,
        [String(req.params.providerId)]
      );
      res.json({ items: rows });
    } catch (err) { next(err); }
  });

  return { initialize, router, get, list, PROVIDERS, APPROVED_HOSTS };
}

module.exports = { createProviderRegistry, PROVIDERS, APPROVED_HOSTS };
