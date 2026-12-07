# Notes for agents working on this repository

## Layout

* `server/` — Express API. `db.js` (schema), `seed.js` (demo data), `auth.js`
  (sessions/roles), `ai.js` (multilingual engine), `index.js` (all routes).
* `web/` — Vite + React app. `src/pages` public pages, `src/pages/app` workspace pages,
  `src/components` layout/charts/icons, `src/lib` api/auth/ui helpers, `src/data` divisions.
* `docker-compose.base44.yml` — one container runs **both** processes via `concurrently`
  (Vite on 3000, API on 3001; Vite proxies `/api`).

## Non-obvious things that will bite you

1. **`node:sqlite` statement methods lose `this` when detached.** `const all = stmt.all; all(1)`
   throws `Illegal invocation` and surfaces as a generic 500. Always call inline or wrap in a
   lambda: `const items = (id) => db.prepare(...).all(id)`.
2. **The database is not in the repo.** It lives in the `iceback_data` volume
   (`ICEBACK_DATA_DIR=/var/lib/iceback`). `seed()` runs on every boot but only inserts demo
   rows when `users` is empty; plans and categories are upserted every boot.
3. **Cookies follow the request protocol.** `sessionCookie()` adds `Secure` only when the
   request is HTTPS (`req.secure` or `x-forwarded-proto`), so the app works over the plain
   sandbox port and over the proxied HTTPS preview.
4. **AI never needs credits.** `server/ai.js` answers offline in en/sn/nd/sw/fr/pt/es.
   `OPENAI_API_KEY` only upgrades quality. Never make the offline path depend on the provider.
5. **`language: 'auto'`** must be resolved to a detected code server-side; passing `'auto'`
   straight into the reply tables silently falls back to English.
6. **Limits are enforced server-side** (`enforceLimit`, invoice monthly cap, AI daily/monthly
   quota). Add new gated features there, not in the UI.

## Verifying a change

```bash
docker compose -f docker-compose.base44.yml up -d --build
curl -s localhost:3000/api/health
docker compose -f docker-compose.base44.yml exec -T app npx vite build   # catches JSX/syntax errors
docker compose -f docker-compose.base44.yml logs --tail=30 app            # watch for "unhandled error"
```

There is no test suite yet; the fastest honest check is the running app plus `vite build`.
