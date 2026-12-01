# Deployment & operations

## Environments

| | development | staging | production |
| --- | --- | --- | --- |
| `APP_ENV` | development | staging | production |
| Demo data | allowed (`ALLOW_DEMO_DATA=true`) | refused | refused |
| Private feed hosts | allowed for tests | refused | refused |
| Secure cookies | no | yes | yes |
| robots.txt | disallow all | disallow all | allow public pages |
| Database | local | separate project | separate project, PITR on |
| Stripe | test keys or none | test keys | live keys |

Use a separate database, Meilisearch index/key, Stripe account mode and `APP_ENCRYPTION_KEY` per environment. Never copy production data to lower environments.

## 1. Database

Any PostgreSQL 15+ works. Recommended: **Supabase** or **Neon** (both include PostGIS).

**Supabase:** create a project, then in *Database → Extensions* enable `postgis`, `pg_trgm`, `unaccent`, `pgcrypto`. Use the **direct connection** string (or the session pooler) as `DATABASE_URL` and set `DATABASE_SSL=true`. STYLEFIND uses its own auth tables, so Supabase Auth isn't required.

Then:

```bash
DATABASE_URL=... npm run db:migrate          # idempotent; run on every deploy before switching traffic
DATABASE_URL=... npm run admin:create -- ops@yourco.com 'long-unique-password' super_admin
```

Migration 002 enables PostGIS automatically when the server has it. Confirm under *Admin → Services*.

The app role should own the tables. Row-level security is `FORCE`d, so the app always sets its request context; don't connect as a role with `BYPASSRLS`.

## 2. Search (optional, recommended past ~50k products)

Use Meilisearch Cloud or the `docker-compose.yml` service. Set `MEILI_HOST` and `MEILI_API_KEY` (an admin key, kept server-side only), then run `npm run search:reindex`. Syncs and moderation re-index affected merchants automatically. If Meilisearch is unreachable, search falls back to PostgreSQL.

## 3. Web app

**Vercel (recommended):** import the repository and set *Root Directory* to `stylefind`. Add every variable from `.env.example` for Production and Preview (Preview = staging values). `vercel.json` schedules `/api/cron/sync` every 15 minutes; set `CRON_SECRET` (Vercel sends it as a bearer token). Add a deploy step or a GitHub Action that runs `npm run db:migrate` before promotion.

**Containers (Railway, Render, Fly.io, ECS, any VM):** use the `Dockerfile` (standalone output). Run two processes from the same image: the web app (`node server.js`) and the worker (`npx tsx scripts/sync-worker.ts`). The Dockerfile and compose file are written but were not built in the development sandbox (no Docker daemon there), so build them once in CI before relying on them.

## 4. Integrations

| Service | Setup |
| --- | --- |
| **Stripe** | Create products/prices or rely on inline prices from `plans` (editable in *Admin → Settings*; paste Stripe Price IDs there to bill existing prices). Webhook endpoint `https://<domain>/api/stripe/webhook` with events `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Enable the Billing Portal in Stripe settings. |
| **Mapbox** | Create a token restricted to the Geocoding API, then set `MAPBOX_TOKEN`. postcodes.io and Zippopotam.us need no keys; allow outbound HTTPS to them. |
| **Anthropic** | `ANTHROPIC_API_KEY`. `ANTHROPIC_MODEL` defaults to `claude-opus-5-5`. Server-side refusal fallbacks are enabled. Usage is limited to ambiguous queries, merchant assistant requests (20/hour/IP) and admin summaries. |
| **Firecrawl** | `FIRECRAWL_API_KEY`. Merchants may only point it at pages on their verified domain. |
| **Shopify / WooCommerce / Magento / feeds** | Configured by each merchant in their dashboard; nothing to set platform-wide. For a Shopify Admin API token, the merchant creates a custom app with `read_products` (and `read_inventory`). |

## 5. Domain

Point the apex/`www` at Vercel (or your load balancer), set `APP_URL=https://yourdomain`, and enable HTTPS. The service worker and installability require HTTPS. Product images load from merchant CDNs over https (CSP `img-src https:`).

## 6. Backups & recovery

- **Database:** enable point-in-time recovery (Supabase Pro / Neon / RDS). Additionally run a nightly logical backup to separate storage:
  `pg_dump --format=custom --no-owner "$DATABASE_URL" > stylefind-$(date +%F).dump`, kept for 30 days and encrypted at rest.
- **Restore drill (quarterly):** `createdb restore_test && pg_restore --no-owner -d restore_test stylefind-YYYY-MM-DD.dump`, point a staging deploy at it, run `npm run test:e2e`.
- **Meilisearch** is a derived index; rebuild it with `npm run search:reindex`.
- **`APP_ENCRYPTION_KEY`:** store it in your secrets manager. Losing it makes stored merchant API tokens unreadable (merchants would reconnect).
- **Data retention jobs:** schedule `DELETE FROM search_events WHERE created_at < now() - interval '25 months'` (cascades impressions), `DELETE FROM sessions WHERE expires_at < now()`, `DELETE FROM audit_logs WHERE created_at < now() - interval '2 years'`.

## 7. Monitoring

- `GET /api/health` for uptime checks (database connectivity).
- Route handlers log unhandled errors with an `[api]` prefix, and the worker logs one line per sync. Ship logs to your platform's log drain. Add Sentry (`@sentry/nextjs`) with its DSN for error tracking; not bundled, to avoid sending data anywhere by default.
- *Admin → Overview* shows search latency (avg/p95), zero-result rate, pending applications, open reports and service configuration. *Admin → Catalogue sync* shows failures.

## 8. Launch checklist

- [ ] `APP_ENV=production`, `ALLOW_DEMO_DATA` unset, `ALLOW_PRIVATE_FEED_HOSTS` unset, demo data removed (`npm run db:seed-demo -- --remove` on any DB where it was loaded)
- [ ] Unique `APP_ENCRYPTION_KEY` and `CRON_SECRET`; secrets only in the hosting provider's secret store
- [ ] Migrations applied; PostGIS shows *Enabled* in *Admin → Overview*
- [ ] Super admin created with a unique password; no shared accounts
- [ ] Stripe live webhook verified with a test event; Billing Portal configured
- [ ] Legal pages reviewed by a UK and a US lawyer; company details filled in; ICO registration done
- [ ] Brand / trademark clearance completed (see BRAND.md)
- [ ] Edge rate limiting / WAF rules for `/api/*` and `/go/*`
- [ ] Backups and PITR enabled; restore drill done once
- [ ] Merchant agreement acceptance recorded for each onboarded retailer; first real retailers onboarded through verification (never imported without authorisation)
- [ ] `npm test` and `npm run test:e2e` green against staging
- [ ] Tested on a physical iPhone and an Android device (install, search, outbound link, return)
