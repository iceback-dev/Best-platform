# ICEBACK TECHNOLOGIES

**Technology that moves businesses forward.**
Built in Zimbabwe for Africa and the world. Contact: **+263 78 837 7887**.

A single full-stack application containing the ICEBACK ecosystem: the Business Cloud,
SMART AI (multilingual, voice), the Marketplace, subscriptions, and the surrounding
divisions.

## Stack

| Layer | Choice |
| --- | --- |
| Front end | React 18 + React Router, Vite, hand-written design system (light/dark) |
| API | Node 22 + Express, `node:sqlite` (no ORM, no native build) |
| Auth | Session cookie + `scrypt` password hashing, server-side role checks |
| AI | Offline multilingual engine by default; optional OpenAI-compatible provider |
| PWA | `manifest.webmanifest` + service worker, installable on Android |

## Run locally

```bash
docker compose -f docker-compose.base44.yml up -d --build
```

* Web + API: <http://localhost:3000> (Vite proxies `/api` to the API on 3001)
* Health: <http://localhost:3000/api/health>

The database lives in the `iceback_data` volume at `/var/lib/iceback/iceback.db`
and is seeded automatically on first boot. To reset the demo data:

```bash
docker compose -f docker-compose.base44.yml down
docker volume rm iceback_data
docker compose -f docker-compose.base44.yml up -d
```

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Business owner (demo workspace) | `demo@iceback.co.zw` | `Demo1234` |
| Administrator | `admin@iceback.co.zw` | `Iceback#2026` |

Change these before any real use.

## What is live, and what is in preview

**Live and functional:** Business Cloud (customers, products/stock, invoices with VAT,
expenses, reports), SMART AI (7 languages, voice input/output, history, quotas),
Marketplace (search, filters, cart, orders, seller listings, admin moderation),
Jobs, Academy, plans/subscriptions with enforced limits, Super Admin, audit log.

**In preview — built, but waiting on a provider, credential or hardware:**
ICEBACK Pay (no gateway is connected until the account holder verifies merchant
ownership), Track (needs GPS hardware/provider), Social Boost (needs official
platform APIs), Digital, Cloud, Creative, Cyber, Smart Home, Logistics, Hustler Hub.

Nothing in the app reports a payment, GPS fix, AI call or social post as successful
when it did not actually happen.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | No | Upgrades SMART AI from the offline engine to a live model. |
| `OPENAI_BASE_URL` | No | OpenAI-compatible endpoint (default `https://api.openai.com/v1`). |
| `OPENAI_MODEL` | No | Model name (default `gpt-4o-mini`). |
| `ICEBACK_DATA_DIR` | No | SQLite directory (default `/var/lib/iceback` in Compose). |

Secrets are supplied through the platform secret store, never committed.
