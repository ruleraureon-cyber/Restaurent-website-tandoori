# STYLEFIND

Location-aware clothing discovery for the **UK and USA**. Shoppers describe what they want in plain words, STYLEFIND searches the catalogues that retailers have connected, groups matching products by retailer, and sends the shopper to the **retailer's own website** to buy. STYLEFIND never sells, ships, holds stock or runs a checkout.

> **Working name.** “STYLEFIND” has known prior uses, including **stylefind.io**, an active Nordic fashion-store discovery site with a very similar concept. Read [docs/BRAND.md](docs/BRAND.md) before investing in the name.

## What makes it different

| Feature | What the shopper gets | Why big marketplaces don't do this |
| --- | --- | --- |
| **⚡ Ready today** | Shops near you that are **open right now (or later today)** and report the item **in stock**, plus retailers with **confirmed same-day delivery**. Opening hours are computed in each shop's own time zone. | Their model is warehouses and parcels. STYLEFIND indexes the high street. |
| **📷 Snap & Find** | Photograph an outfit; AI names the pieces; one tap searches real retailer stock. The photo is downscaled on the device and never stored. | Results here are real independent shops, not look-alike listings. |
| **📏 Your size, in stock** | Save sizes once (on-device). Results and product pages show **“Your size M in stock”** from the retailer's own variant stock, with a filter for it. Kids' sizes are never confused with adult sizes. | — |
| **💷 The real price, delivered** | Every product shows **price + the shop's confirmed delivery fee** (free-over thresholds applied), the fastest option, and a *Lowest price delivered* sort. Unknown fees are labelled unknown. | No drip pricing, no surprise fees at checkout. |
| **♥ Save & price-drop tracking** | Heart any product, with no account needed. The Saved page compares today's price with the price when you saved it; the product page charts the price history recorded by our syncs. | — |
| **⚖️ Compare at other shops** | Every product page lists the same kind of item at other verified shops, with distance and “£X less” where cheaper. | Sends you to the best shop, even if it's someone else. |
| **🧾 Honest by design** | No fake countdowns or “only 2 left”; stock shown with its update time; at most one labelled sponsored shop; data stays on the device. | Dark patterns are a known complaint about bargain marketplaces. |

## What's in the box

| Area | What works | Verified how |
| --- | --- | --- |
| Customer PWA | Home with category browsing, trending, nearby/featured/online/hybrid/next-day/recent sections; natural-language search; filters & 6 sorts; retailer profiles; outbound redirect with click tracking; installable PWA with offline page | Playwright E2E (desktop + iPhone 13 emulation, 320–1440 px) |
| Search engine | Rule-based query understanding (product type, UK/US synonyms, gender, colour, size, price, material, style, brand, tier, place, “near me”, delivery speed, collection, stock); PostgreSQL weighted full-text + trigram typo fallback; optional Meilisearch engine; retailer grouping; geo distance; verified-delivery filtering; labelled sponsored slot; zero-result suggestions | Unit + integration tests against PostgreSQL and a real Meilisearch 1.11 binary |
| Locations | Country switch, manual postcode/ZIP, device location, geocoding chain (Mapbox → postcodes.io → Zippopotam.us → offline area table), distance in miles | Unit + E2E (offline table only: the external geocoders are blocked in the build sandbox) |
| Catalogue integration | Shopify (storefront + Admin API), WooCommerce Store API, Magento REST, Wix/Google XML feeds, CSV/TSV, STYLEFIND JSON feed, optional Firecrawl; scheduled sync worker; create/update/delete, price & stock snapshots, logs, backoff, mass-deletion guard, domain-locked product links | Shopify path end to end (fixture store over HTTP); CSV/XML/Woo/Shopify normalisers unit-tested; **Magento and Firecrawl are implemented but untested against live services** |
| Merchants | Registration, website ownership verification (DNS TXT / meta tag / file), profile, stores & opening hours, delivery options (confirmed only), catalogue connect/sync/pause/disconnect, product visibility, referral parameters, analytics (impressions, clicks, CTR, top queries), plans, AI assistant (optional) | E2E for all 7 merchant acceptance steps |
| Admin | Approvals with reasons, manual verification, suspension, listing moderation, sync monitor, search & referral analytics, zero-result demand, revenue (recorded Stripe MRR), sponsored placements, listing reports, users/roles, categories/countries/plan prices, trust checks, audit log, service status | E2E for all 6 admin acceptance steps |
| Security | bcrypt, hashed server-side sessions, lockout, RBAC, PostgreSQL row-level security, same-origin checks, rate limits, CSP & security headers, SSRF-safe fetching, AES-256-GCM credential encryption, Stripe signature verification, audit logs | Unit tests + E2E (cross-merchant writes, merchant → admin API) |
| Billing | Stripe Checkout, Billing Portal, webhooks syncing plan status | **Not tested against Stripe** (no keys); signature verification is unit-tested |

### Needs credentials (built, not connected)

| Service | Env vars | Without it |
| --- | --- | --- |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Billing buttons explain billing is off; no payment taken |
| Meilisearch (managed or self-hosted) | `MEILI_HOST`, `MEILI_API_KEY` | PostgreSQL search (tested, fine for MVP scale) |
| Mapbox | `MAPBOX_TOKEN` | postcodes.io (UK) / Zippopotam.us (US), then an approximate offline table |
| Anthropic | `ANTHROPIC_API_KEY` | Snap & Find shows a “not switched on” notice; no AI rephrasing of unusual queries; merchant assistant & admin trend summary disabled (rule-based checks still work) |
| Firecrawl | `FIRECRAWL_API_KEY` | “Page extraction” connector unavailable |

No real retailers are connected. The ten **demo retailers** are fictional, marked “(Demo)” everywhere, use generated “DEMO IMAGE” artwork, and are refused when `APP_ENV=production`.

## Quick start (development)

Requirements: Node 20+, PostgreSQL 15+ (with `pg_trgm`, `unaccent`; PostGIS optional), optionally Meilisearch.

```bash
cd stylefind
npm install
cp .env.example .env.local              # set DATABASE_URL and APP_ENCRYPTION_KEY
npm run db:migrate
npm run admin:create -- you@example.com 'a-long-password' super_admin
npm run db:seed-demo                    # optional, clearly-labelled demo retailers
npm run dev                             # http://localhost:3000
```

Demo retailers' “official websites” are served at `http://<slug>.localhost:3000` so the outbound journey can be tested on a separate origin. Or run everything with Docker: see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js app |
| `npm run lint` | TypeScript type-check |
| `npm test` | Unit + integration tests (needs PostgreSQL; uses `TEST_DATABASE_URL`, default `stylefind_test`, **dropped and recreated**). Set `MEILI_TEST_HOST` to include the Meilisearch test |
| `npm run test:e2e` | Browser acceptance tests against a running server (`BASE_URL`, `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) |
| `npm run db:migrate` | Apply `db/migrations/*.sql` once each |
| `npm run db:seed-demo` (`-- --remove`) | Load / remove demo retailers |
| `npm run admin:create -- <email> <password> [super_admin]` | Create or reset an administrator |
| `npm run worker:sync` (`-- --once`) | Catalogue sync worker |
| `npm run search:reindex` | Rebuild the Meilisearch index |
| `npm run icons` | Re-render PNG app icons from `public/icons/icon.svg` |

## Test results (this build)

- `npm test`: **57/57** passed (parser, feeds, security, geo, opening hours, delivered cost, sizes, search & sync integration, Ready today, size filtering, product detail, row-level security, Meilisearch).
- `npm run test:e2e`: **35/35** acceptance steps passed: customer 1–10, standout features (sizes, product page, save & price drop, Ready today, Snap & Find without AI), merchant 1–7 plus data isolation, admin 1–6, mobile 1–4 (including install, service worker, offline fallback, no overflow at 320/390/768/1024/1440 px).
- Snap & Find was **not run against the live AI model** (no `ANTHROPIC_API_KEY` here); its “not configured” path is tested.
- Not tested: a physical iPhone, live Stripe, live Shopify/Woo/Magento stores, the Docker image (no Docker daemon in the build environment), PostGIS (the code path is written; this environment's PostgreSQL has no PostGIS, so the fallback distance function was used).

- `npm audit --omit=dev`: one advisory chain, in the PostCSS copy bundled inside Next.js 15 (build-time CSS processing of our own stylesheets only, so no untrusted input reaches it). The fix requires Next 16, a major upgrade; schedule it before launch.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): stack decisions, modules, data model, search design, security model, scaling path, native apps.
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): environments, Supabase/Neon/RDS, migrations, Meilisearch, Vercel/Docker, worker, Stripe, domains, backups, launch checklist.
- [docs/BRAND.md](docs/BRAND.md): name evaluation, identity, tokens.
- `/docs/feed-spec` in the app: merchant feed specification.
- Legal pages (`/legal/*`) are **drafts for legal review**, not compliance claims.
