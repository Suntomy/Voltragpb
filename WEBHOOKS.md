# Global Pilgrim — Webhook & Ledger Gateway

Two servers ship with the platform:

| File | Purpose | Dependencies |
|---|---|---|
| `server.js` | Demo bank API + static site + built-in webhook receiver | none (Node core) |
| `gateway.js` | Production webhook gateway with PostgreSQL double-entry ledger | express, pg, helmet, pino, express-rate-limit |

## 1. Install

```bash
npm install
cp .env.example .env      # fill DATABASE_URL, ADMIN_TOKEN and provider keys
```

## 2. Run

```bash
npm start                 # banking app + demo API on :8080
npm run gateway           # webhook gateway on :8090
```

`gateway.js` creates its schema on boot (`gpb_webhook_events`, `gpb_ledger_accounts`,
`gpb_ledger_entries`, `gpb_transactions`, `gpb_audit_logs`) and seeds the chart of
accounts `1000 / 2000 / 2100 / 4100 / 5100`.

## 3. Endpoints

### Public (signature-verified)

| Method | Path | Signature header |
|---|---|---|
| POST | `/api/webhooks/monnify` | `monnify-signature` (HMAC-SHA512) |
| POST | `/api/webhooks/paystack` | `x-paystack-signature` (HMAC-SHA512) |
| POST | `/api/webhooks/flutterwave` | `verif-hash` (shared secret) |
| POST | `/api/webhooks/nibss` | `x-nibss-signature` (HMAC-SHA512) |
| POST | `/api/gpb/webhooks/transfer` | optional |
| POST | `/api/gpb/webhooks/deposit` | optional |
| POST | `/api/gpb/webhooks/withdrawal` | optional |
| POST | `/api/gpb/webhooks/status` | optional |

### Admin (`Authorization: Bearer $ADMIN_TOKEN`)

| Method | Path | Returns |
|---|---|---|
| GET | `/api/gpb/webhooks/logs?limit=100` | recent events |
| GET | `/api/gpb/webhooks/status` | counts by provider + ledger balance check |
| GET | `/api/ledger/trial-balance` | debit/credit per account |

### Paystack utilities

| Method | Path | Body / query |
|---|---|---|
| GET | `/api/verify-account?account_number=0123456789&bank_code=058` | resolves account name |
| POST | `/api/withdraw` | `{ account_number, bank_code, account_name, amount, reference, narration }` |

## 4. Posting rule

Every accepted event posts one balanced journal:

```
Dr 1000 Cash & Settlement Assets        amount
Cr 2000 Customer Deposits               amount - fee
Cr 4100 Fee & Commission Income         fee
```

Duplicate deliveries are rejected by `UNIQUE (provider, event_id)`; the handler
returns `{ ok: true, duplicate: true }` with HTTP 200 so providers stop retrying.

## 5. Monnify sandbox configuration

```
API key        MK_TEST_Y4MZG4LTF4
Secret key     HJ7R8AV8QSJNZ9U98BXH8E49KCJR073Q
Wallet         3855158987
Base URL       https://sandbox.monnify.com
Contract       Default Contract · 6931063816
Methods        CARD · USSD · DIRECT DEBIT · ACCOUNT TRANSFER · CASH · PHONE NUMBER
```

Point the Monnify dashboard webhook URL at `https://your-host/api/webhooks/monnify`.

## 6. Demo webhook receiver (no database)

`server.js` already answers all nine paths in memory so the UI can be exercised
without PostgreSQL:

```bash
curl -X POST http://localhost:8080/api/webhooks/monnify \
  -H 'Content-Type: application/json' \
  -d '{"eventId":"TEST-1","eventType":"SUCCESSFUL_TRANSACTION","eventData":{"amount":5000,"currency":"NGN"}}'
# {"ok":true,"eventId":"TEST-1","id":"WHK-...","status":"processed"}

curl http://localhost:8080/api/gpb/webhooks/logs
```
