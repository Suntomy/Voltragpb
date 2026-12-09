/* ============================================================================
   gpb-security.js — authentication, authorisation, audit and secret handling
   for the GPB Master Administrator surface.

   Exposes:
     createSecurity({ pool, secretKey, sessionTtlMs, cookieName })
       -> { initialize, requireAdmin, requirePermission, audit,
            sessionMiddleware, router, protectAdminOrigin,
            encryptSecret, decryptSecret, hashPassword, verifyPassword,
            requireCustomer, createSession, destroySession }
   ========================================================================== */
"use strict";

const crypto = require("crypto");
const express = require("express");

const PERMISSIONS = {
  SUPER_ADMIN: ["*"],
  ADMIN: [
    "overview:read", "transactions:read", "transactions:approve", "accounts:read",
    "banks:read", "banks:write", "connectors:read", "connectors:write",
    "ledger:read", "webhooks:read", "audit:read", "wallets:write"
  ],
  AUDITOR: ["overview:read", "transactions:read", "accounts:read", "ledger:read", "webhooks:read", "audit:read"],
  OPERATOR: ["overview:read", "transactions:read", "accounts:read", "banks:read", "connectors:read", "ledger:read"]
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS gpb_admin_users (
  id            BIGSERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  display_name  TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'ADMIN',
  status        TEXT NOT NULL DEFAULT 'ACTIVE',
  mfa_secret    TEXT,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gpb_admin_sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     BIGINT NOT NULL REFERENCES gpb_admin_users(id) ON DELETE CASCADE,
  ip          TEXT,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS gpb_admin_sessions_user_idx ON gpb_admin_sessions(user_id);

CREATE TABLE IF NOT EXISTS gpb_audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  actor_id   BIGINT,
  actor      TEXT,
  action     TEXT NOT NULL,
  detail     TEXT,
  ip         TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS gpb_audit_logs_created_idx ON gpb_audit_logs(created_at DESC);
`;

function sha256(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function scrypt(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(String(password), salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err); else resolve(key);
    });
  });
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = await scrypt(password, salt);
  return `scrypt$${salt}$${key.toString("hex")}`;
}

async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const key = await scrypt(password, parts[1]);
  const expected = Buffer.from(parts[2], "hex");
  if (expected.length !== key.length) return false;
  return crypto.timingSafeEqual(key, expected);
}

function createSecurity(options) {
  const opts = options || {};
  const pool = opts.pool;
  const secretKey = opts.secretKey || process.env.GPB_SECRET_KEY;
  const sessionTtlMs = opts.sessionTtlMs || 8 * 60 * 60 * 1000;
  const cookieName = opts.cookieName || "gpb_admin";
  const secureCookie = process.env.NODE_ENV === "production";

  if (!pool) throw new Error("createSecurity requires a pg pool.");
  if (!secretKey || secretKey.length < 32) throw new Error("GPB_SECRET_KEY must be at least 32 characters.");

  const keyMaterial = crypto.createHash("sha256").update(secretKey).digest();

  /* ---------------- secret encryption (AES-256-GCM) ---------------- */
  function encryptSecret(plain) {
    if (plain == null) return null;
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", keyMaterial, iv);
    const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v1.${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
  }

  function decryptSecret(payload) {
    if (!payload) return null;
    const parts = String(payload).split(".");
    if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Unrecognised secret envelope.");
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const data = Buffer.from(parts[3], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", keyMaterial, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  }

  /* ---------------- audit ---------------- */
  async function audit(actor, action, detail, req) {
    try {
      await pool.query(
        `INSERT INTO gpb_audit_logs (actor_id, actor, action, detail, ip, user_agent)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          actor && actor.id ? actor.id : null,
          actor ? (actor.email || actor.name || String(actor)) : "SYSTEM",
          String(action).slice(0, 120),
          detail == null ? null : String(detail).slice(0, 2000),
          req ? (req.ip || req.headers["x-forwarded-for"] || null) : null,
          req ? String(req.headers["user-agent"] || "").slice(0, 400) : null
        ]
      );
    } catch (err) {
      /* Auditing must never break the request path, but it must be visible. */
      console.error("[gpb-security] audit write failed:", err.message);
    }
  }

  /* ---------------- sessions ---------------- */
  function readToken(req) {
    const header = req.headers.authorization || "";
    if (/^Bearer\s+/i.test(header)) return header.replace(/^Bearer\s+/i, "").trim();
    const cookie = req.headers.cookie || "";
    const match = cookie.split(";").map(s => s.trim()).find(s => s.startsWith(cookieName + "="));
    return match ? decodeURIComponent(match.slice(cookieName.length + 1)) : null;
  }

  async function createSession(user, req) {
    const token = crypto.randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + sessionTtlMs);
    await pool.query(
      `INSERT INTO gpb_admin_sessions (token_hash, user_id, ip, user_agent, expires_at)
       VALUES ($1,$2,$3,$4,$5)`,
      [sha256(token), user.id, req ? req.ip : null, req ? String(req.headers["user-agent"] || "").slice(0, 400) : null, expiresAt]
    );
    return { token, expiresAt };
  }

  async function destroySession(token) {
    if (!token) return;
    await pool.query(`UPDATE gpb_admin_sessions SET revoked_at = now() WHERE token_hash = $1`, [sha256(token)]);
  }

  async function resolveSession(req) {
    const token = readToken(req);
    if (!token) return null;
    const { rows } = await pool.query(
      `SELECT s.token_hash, s.expires_at, s.revoked_at,
              u.id, u.email, u.display_name, u.role, u.status
         FROM gpb_admin_sessions s
         JOIN gpb_admin_users u ON u.id = s.user_id
        WHERE s.token_hash = $1`,
      [sha256(token)]
    );
    const row = rows[0];
    if (!row) return null;
    if (row.revoked_at) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) return null;
    if (row.status !== "ACTIVE") return null;
    return {
      token,
      user: { id: row.id, email: row.email, name: row.display_name, role: row.role }
    };
  }

  /* ---------------- middleware ---------------- */
  async function sessionMiddleware(req, res, next) {
    try {
      req.gpb = req.gpb || {};
      const session = await resolveSession(req);
      if (session) {
        req.gpb.admin = session.user;
        req.gpb.token = session.token;
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  function requireAdmin(req, res, next) {
    if (req.gpb && req.gpb.admin) return next();
    res.status(401).json({ error: "UNAUTHENTICATED", message: "Administrator session required." });
  }

  function permissionsFor(role) {
    return PERMISSIONS[role] || [];
  }

  function requirePermission(permission) {
    return function (req, res, next) {
      const admin = req.gpb && req.gpb.admin;
      if (!admin) return res.status(401).json({ error: "UNAUTHENTICATED", message: "Administrator session required." });
      const granted = permissionsFor(admin.role);
      if (granted.includes("*") || granted.includes(permission)) return next();
      audit(admin, "PERMISSION_DENIED", `${permission} denied for role ${admin.role}`, req);
      return res.status(403).json({ error: "FORBIDDEN", message: `Role ${admin.role} lacks ${permission}.` });
    };
  }

  function requireCustomer(req, res, next) {
    const id = req.headers["x-gpb-customer"] || (req.gpb && req.gpb.customerId);
    if (!id) return res.status(401).json({ error: "UNAUTHENTICATED", message: "Customer identity required." });
    req.gpb = req.gpb || {};
    req.gpb.customerId = String(id);
    next();
  }

  /* ---------------- origin protection ---------------- */
  function protectAdminOrigin(req, res, next) {
    const origin = req.headers.origin;
    if (!origin) return next(); /* same-origin navigations and server-to-server */
    const allowed = (process.env.GPB_ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
    if (!allowed.length) return next();
    if (allowed.includes(origin)) return next();
    return res.status(403).json({ error: "ORIGIN_REJECTED", message: "Origin is not permitted for administrative requests." });
  }

  /* ---------------- router ---------------- */
  const router = express.Router();

  router.post("/login", async (req, res, next) => {
    try {
      const email = String((req.body && req.body.email) || "").trim().toLowerCase();
      const password = String((req.body && req.body.password) || "");
      if (!email || !password) {
        return res.status(400).json({ error: "INVALID_INPUT", message: "Email and password are required." });
      }
      const { rows } = await pool.query(
        `SELECT id, email, display_name, password_hash, role, status FROM gpb_admin_users WHERE lower(email) = $1`,
        [email]
      );
      const user = rows[0];
      const ok = user ? await verifyPassword(password, user.password_hash) : false;
      if (!user || !ok || user.status !== "ACTIVE") {
        await audit({ email }, "ADMIN_LOGIN_FAILED", "Rejected credentials", req);
        return res.status(401).json({ error: "INVALID_CREDENTIALS", message: "Invalid administrator credentials." });
      }
      const session = await createSession(user, req);
      await pool.query(`UPDATE gpb_admin_users SET last_login_at = now() WHERE id = $1`, [user.id]);
      await audit({ id: user.id, email: user.email }, "ADMIN_LOGIN", `Role ${user.role}`, req);
      res.cookie(cookieName, session.token, {
        httpOnly: true, sameSite: "lax", secure: secureCookie,
        maxAge: sessionTtlMs, path: "/"
      });
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        name: user.display_name,
        email: user.email,
        role: user.role
      });
    } catch (err) { next(err); }
  });

  router.get("/session", requireAdmin, (req, res) => {
    res.json({ admin: req.gpb.admin, expiresAt: null });
  });

  router.post("/logout", async (req, res, next) => {
    try {
      const token = readToken(req);
      if (token) await destroySession(token);
      if (req.gpb && req.gpb.admin) await audit(req.gpb.admin, "ADMIN_LOGOUT", "Session terminated", req);
      res.clearCookie(cookieName, { path: "/" });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  /* ---------------- bootstrap ---------------- */
  async function initialize() {
    await pool.query(SCHEMA);
    const email = (process.env.GPB_ADMIN_EMAIL || "adegan95@gmail.com").toLowerCase();
    const password = process.env.GPB_ADMIN_PASSWORD || "Adegan95@2026";
    const name = process.env.GPB_ADMIN_NAME || "Olawale Abdul-ganiyu Adeshina";
    const { rows } = await pool.query(`SELECT id FROM gpb_admin_users WHERE lower(email) = $1`, [email]);
    if (!rows.length) {
      const hash = await hashPassword(password);
      await pool.query(
        `INSERT INTO gpb_admin_users (email, display_name, password_hash, role) VALUES ($1,$2,$3,'SUPER_ADMIN')`,
        [email, name, hash]
      );
      console.log(`[gpb-security] seeded SUPER_ADMIN ${email}`);
    }
    return { ok: true };
  }

  return {
    initialize,
    requireAdmin,
    requirePermission,
    requireCustomer,
    audit,
    sessionMiddleware,
    router,
    protectAdminOrigin,
    encryptSecret,
    decryptSecret,
    hashPassword,
    verifyPassword,
    createSession,
    destroySession,
    PERMISSIONS
  };
}

module.exports = { createSecurity, hashPassword, verifyPassword, PERMISSIONS };
