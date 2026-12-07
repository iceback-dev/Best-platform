# ICEBACK TECHNOLOGIES

**Technology that moves businesses forward.**

A working business platform: company workspace (CRM, inventory, sales, invoicing, projects,
payroll), marketplace with buyer and seller accounts, advertising manager, multilingual AI module,
jobs, consent-based tracking, verification, subscriptions and a super-admin console.

Built for Zimbabwe, Africa and worldwide. Dark navy / black / silver with electric blue and purple.

## Stack

| Layer | Technology |
| --- | --- |
| API | Node.js 22, Express, PostgreSQL 16, bcrypt + JWT cookie sessions, multer uploads |
| Web | React 18, Vite 6, React Router, Recharts |
| Runtime | Docker Compose (`docker-compose.base44.yml`) |

## Run it

```bash
docker compose -f docker-compose.base44.yml up -d --build
```

The app is served on **http://localhost:3000** (Vite proxies `/api` to the API container).
`SESSION_SECRET` must be present in the app environment; the API exits without it.

**The first account you register becomes the platform administrator** — there are no seeded users
or demo records. Reference data only (plans, categories, ad packages, divisions, integration rows)
is created at startup.

## What is real

- Every dashboard number, invoice, order, payment, review, impression and click comes from the
  database. Empty states are shown until real records exist.
- Plan limits are enforced on the server; the UI shows which limit was reached.
- Payments are recorded with a unique reference and activate a plan, advert, order or add-on **only
  after verification** — by an administrator, or by the card gateway once Stripe is connected.
- Integrations are marked `NOT CONNECTED` until real credentials exist and a test succeeds.
  SMART AI refuses to answer without a provider key instead of inventing responses.
- Verification badges require document review; payment never buys a badge.
- Tracking devices require recorded consent and push their own positions with a device token.

## Modules

Business Cloud (customers, products, sales, invoices, quotations, expenses, suppliers, employees,
payroll, projects, tasks, appointments, deliveries, documents, reports) · SMART AI (chat, voice
dictation, speech replies, translation, conversation history, usage limits) · Marketplace (stores,
listings, cart, orders, reviews, disputes, commission) · Advertising manager (packages, campaigns,
real impressions and clicks, human approval, automatic expiry) · Jobs (postings, applications, CVs) ·
Tracking (devices, positions, geofences, share links) · Verification · Subscriptions & add-ons ·
Super admin (users, companies, payments, moderation, integrations, plans, audit log).

## Configuration

| Variable | Purpose |
| --- | --- |
| `SESSION_SECRET` | **Required.** Signs the session cookie. |
| `DATABASE_URL` | Set by compose to the `db` service. |
| `OPENAI_API_KEY` | Enables SMART AI (OpenAI-compatible chat completions). |
| `AI_BASE_URL`, `AI_MODEL` | Optional provider overrides. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card checkout and verified callbacks. |

Secrets are delivered by the platform into `/run/base44/app.env`; never commit them.

## Checks

```bash
# API health through the web proxy
curl -s http://localhost:3000/api/health

# API tests
docker compose -f docker-compose.base44.yml exec -T api npm test
```
