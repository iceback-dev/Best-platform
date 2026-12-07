# ICEBACK TECHNOLOGIES — working notes for agents

TECHNOLOGY THAT MOVES BUSINESSES FORWARD.
Business cloud + marketplace + multilingual AI + advertising + jobs + tracking, built as one
Node/Express API with a PostgreSQL database and a React (Vite) client.

## How it runs

- `docker-compose.base44.yml` is the only supported way to run it. Three services:
  - `db` — PostgreSQL 16, named volume `db_data`.
  - `api` — `node:22`, repo mounted at `/workspace`, runs `npm install`, then
    `node src/migrate.js` (idempotent schema + reference seed), then `node --watch src/index.js` on port 4000.
  - `web` — `node:22`, Vite dev server on **host port 3000**, proxies `/api` and `/uploads` to `api:4000`
    (single origin, so the session cookie is same-site).
- Uploaded files live in the `uploads` volume (`/data/uploads`): `public/` is served at `/uploads/*`,
  `private/` is only reachable through `GET /api/files/:id` for the owner or an administrator.
- `SESSION_SECRET` is required at boot; it is delivered through `/run/base44/app.env`.
  Without it the API exits with a clear message.

```bash
docker compose --project-name app --project-directory "$BASE44_PROJECT_ROOT" \
  -f "$BASE44_CONFIG_ROOT/docker-compose.base44.yml" up -d --build
# config lives in the repo when no environment repo is configured:
docker compose -f docker-compose.base44.yml up -d --build
```

## First-run behaviour (important)

- **The first account registered becomes the platform administrator.** There is no seeded user.
  Register once, then everything else is created through the UI. Do not seed demo users,
  customers, sales or payments — the product must only ever show real records.
- `server/src/seed.js` inserts **reference data only**: plans, marketplace categories, ad packages,
  add-ons, divisions, integration rows and platform settings.
- Resetting to a clean install:
  `TRUNCATE ... CASCADE` on the app tables, then `node src/migrate.js` inside the `api` container.

## Conventions

- API responses are `{ item }`, `{ items, total }` or `{ error: { code, message } }`.
- Every business query is scoped by `company_id` resolved from the `X-Company-Id` header (or the
  user's first membership) in `requireCompany`. Never query business tables without it.
- Company-scoped CRUD goes through `companyResource()` in `server/src/lib/resource.js`; it validates
  fields, enforces plan quotas and writes audit rows.
- Plan limits are server-enforced (`server/src/lib/entitlements.js`). Hitting a limit returns
  HTTP 402 `PLAN_LIMIT`; the client shows the message.
- Payments are rows in `payments`. `verifyPayment()` is the only place that activates a plan, ad,
  order or add-on. Never trust a client flag or an uploaded screenshot.
- Integrations (`integration_settings`) start as `NOT_CONNECTED` and only become `CONNECTED` after a
  real test. The AI route refuses to answer without a provider key (503 `AI_NOT_CONNECTED`).

## Verification

- `curl -s http://localhost:3000/api/health` → `{"ok":true}` (through the Vite proxy).
- `docker compose ... exec -T api node --test` — API unit tests (see `server/test/`).
- End-to-end checks are easiest as a Node script executed inside the `api` container with `fetch`
  (login per role with separate cookie jars, then drive the endpoints).
- UI flows: register → dashboard → create customer/product → invoice (line totals) → marketplace →
  advertising → admin payment verification.

## Gotchas

- Route order matters: `/store/me` must be declared before `/store/:slug` (already done).
- `documents`-style tables differ: invoices have `due_date`, quotations have `valid_until`; the shared
  handler in `business.js` picks the right column from `hasValidUntil`.
- The preview proxy rewrites the request host; Vite `allowedHosts` only gets the sandbox wildcard when
  `BASE44_PREVIEW_MODE=1`. The app's own config is untouched otherwise.
- Do not commit secrets. Third-party credentials belong in the platform secret store, not in git.
