# Architecture

## Decisions

| Concern | Choice | Why (cost · scale · reliability · complexity) |
| --- | --- | --- |
| App | **Next.js 15 (App Router) + React 19 + TypeScript**, one modular app | Server-rendered, SEO-friendly public pages and the JSON API in one deployable. No microservices: modules live under `src/lib/*` with clear boundaries and can be split out later. |
| Styling | Tailwind CSS v4 with CSS-variable design tokens | Small CSS, consistent tokens, light/dark themes. |
| Database | **PostgreSQL 15+** (Supabase, Neon or RDS) with `pg_trgm`, `unaccent`; **PostGIS when available** | One source of truth. Row-level security for merchant isolation. Migrations are plain SQL, portable across providers. |
| Auth | Built-in email/password with hashed server-side sessions | No vendor lock-in or extra cost at MVP. Only `getSession()/requireUser()` know about auth, so Supabase Auth / Clerk can replace it later. |
| Search | **PostgreSQL full-text + trigram by default; Meilisearch adapter** behind the same `ProductEngine` interface | Postgres search is free, transactional and fast enough for tens of thousands of products (median ~10 ms locally). Meilisearch (chosen over Typesense for out-of-the-box typo tolerance, synonyms and a simple managed offering) is switched on with `MEILI_HOST` when the catalogue or traffic grows. Both are tested. |
| Semantic search | **Not using embeddings yet** | The vocabulary-driven parser plus synonym groups covers the brief's queries deterministically, at zero marginal cost. An optional LLM rephrases only queries the parser understands nothing of. Add embeddings (pgvector) when zero-result analytics show vocabulary gaps the synonym table can't close. |
| Geo | Geocoding chain: Mapbox → postcodes.io → Zippopotam.us → offline area table. Distances: PostGIS `geography`, falling back to a SQL haversine function | postcodes.io (UK, Open Government Licence data) and Zippopotam.us are free; Mapbox adds address geocoding at 100k free requests/month, cheaper than Google Maps Platform for this use. Map display links to OpenStreetMap, so there's no map SDK cost. |
| Payments | Stripe Checkout + Billing Portal + webhooks (REST) | Merchant subscriptions only; shopper purchases never touch STYLEFIND. |
| AI | Anthropic Messages API via `@anthropic-ai/sdk`, optional | Used for ambiguous-query rephrasing, the merchant assistant (drafts only, confirmation required) and admin trend summaries. Never a source of products, prices, stock or delivery. |
| Jobs | `scripts/sync-worker.ts` (long-running, `SKIP LOCKED`) **or** `/api/cron/sync` (Vercel Cron) | Works on serverless or containers; safe with several workers. |
| Hosting | Vercel (web) + managed Postgres + optional Meilisearch Cloud; or Docker Compose on any VM | See DEPLOYMENT.md. |

## Module map

```
src/
  app/(site)/            public pages, merchant dashboard (/merchant/*), admin (/admin/*)
  app/api/v1/            public JSON API: search, geocode, shops, reports  (native-app ready)
  app/api/auth|account   sign-in, sign-up, data export / erasure
  app/api/merchant/*     merchant self-service API (session + ownership checked)
  app/api/admin/*        admin API (requireAdmin)
  app/go/[slug]          outbound redirect + referral click logging
  app/demo-store, demo-img   development-only demo storefronts and placeholder images
  lib/search/            vocabulary, parser, pg-engine, meili, engine (orchestration), request mapping
  lib/integrations/      platform connectors, CSV/XML parsers, enrichment, sync pipeline
  lib/ai/                Claude wrapper, query interpretation, merchant assistant
  lib/                   db, auth, api helpers, merchants, admin, analytics, referral, stripe, geo, net (SSRF guard), crypto, verification
db/migrations/           SQL migrations (001 schema, 002 search/geo/RLS, 003 FK fixes)
scripts/                 migrate, seed-demo, create-admin, sync-worker, reindex, make-icons
tests/unit, integration, e2e
```

## Search pipeline

1. **Parse** (`lib/search/parser.ts`): extracts price ranges/ceilings with currency, delivery speed (“tomorrow”, “same day”, “fast”), free delivery, collection, stock, “near me” / “in <city>”, online / physical, sizes, tier (affordable/luxury), gender, product types (UK/US synonyms plus related types, e.g. *jacket → coat*), colours, materials, styles, known brands (from the live index), categories, and shop-finding intent. Remaining words become required terms. Each extraction becomes a visible “Understood” chip.
2. **Retrieve products** (`ProductEngine`): Postgres builds a weighted `tsquery` (english + simple configs, prefix matching) with structured filters. If nothing matches, it retries with trigram `word_similarity` for typos. Meilisearch uses filters plus synonyms and returns ranked ids.
3. **Retailer stage** (`engine.ts`, always Postgres): approval, country eligibility (sells in the country, or has *confirmed* delivery to it), merchant type, nearest store (PostGIS or haversine), radius for “near me”, verified delivery rules (local delivery only counts when the shopper's location is inside the confirmed radius), sourced ratings.
4. **Merge** shop-name / shop-finding matches, attach previews, compute facets, **sort** (relevance, nearest, fastest verified delivery, lowest price, highest *sourced* rating, recent), choose **at most one sponsored** retailer (must also match), paginate.
5. **Log** the search event and impressions (no IP, cookie or user id).

## Data model (highlights)

`users`, `sessions` (sha256 tokens), `customer_profiles` (coarse area only) · `merchants`, `merchant_members` (who can act), `merchant_websites` (verification; one verified owner per domain), `store_locations`, `delivery_options` (`verified` + `source`), `merchant_ratings` (with source URL, admin-verified) · `merchant_integrations` (encrypted credentials, schedule, failure count), `sync_runs` (counts + log), `products` (+ `search_vector`, availability confidence, visibility), `product_variants`, `product_attributes`, `inventory_snapshots`, `brands`, `categories`, `countries` · `search_events`, `search_impressions`, `profile_views`, `referral_clicks` · `plans`, `subscriptions`, `sponsored_placements` · `listing_reports`, `audit_logs`.

Money is integer minor units plus an ISO currency; prices are only compared within the shopper's currency (no FX guessing).

## Security model

- **RBAC**: `customer`, `merchant`, `admin`, `super_admin`. Route handlers call `requireUser/requireAdmin/merchantContext`. Admin pages redirect non-admins.
- **Row-level security** on merchant-owned tables (`products`, `store_locations`, `delivery_options`, `merchant_websites`, `merchant_integrations`, `sync_runs`, `subscriptions`): writes require the system role, an admin, or membership of the merchant. Integration credentials and subscriptions aren't readable by other merchants. Each transaction sets `app.user_id` / `app.role`. `qSystem()` is used only after authorisation in code.
- **Sessions**: 256-bit random tokens, stored hashed, HttpOnly, SameSite=Lax, Secure in staging/production, 14-day expiry. bcrypt cost 12. Lockout after 8 failures. Unknown emails take the same time to check as known ones.
- **CSRF**: SameSite cookies plus an Origin check on every mutating API call.
- **SSRF**: merchant URLs must be https, public DNS, no credentials, with redirects re-validated and size/time limits (`lib/net.ts`). XML feeds with inline DTDs are refused.
- **Outbound links** only go to the merchant's verified domain; product URLs off that domain are dropped at sync time.
- **Headers**: CSP, `frame-ancestors 'none'`, HSTS, nosniff, Referrer-Policy, Permissions-Policy.
- **Rate limits** on search, geocoding, login, sign-up, reports, verification, manual sync, the assistant and the click counter. In-memory per instance; add edge/WAF rules or Redis for multiple instances.
- **Secrets** only in environment variables; merchant API tokens AES-256-GCM encrypted with `APP_ENCRYPTION_KEY`.
- **Privacy**: no tracking cookies, no IPs stored with analytics, approximate location only, customer export/erasure endpoints.

## Native apps later

Everything a shopping app needs is already JSON: `GET /api/v1/search`, `GET /api/v1/shops/:slug`, `GET /api/v1/geocode`, `POST /api/v1/reports`, `/go/:slug` for outbound links (open in `SFSafariViewController` / Custom Tabs, never a WebView iframe). Add token-based auth (bearer sessions) alongside cookies when a native merchant app is needed.

## Scaling path

1. Turn on Meilisearch (`MEILI_HOST`), then run `npm run search:reindex`.
2. Move rate limiting to the edge / Redis. Add a read replica for analytics queries.
3. Roll up `search_impressions` daily once volumes grow (a partitioned or aggregate table).
4. Split the sync worker onto its own autoscaled container; it is already independent.
5. Consider pgvector embeddings when zero-result queries show semantic gaps.

## Shopper features (v0.2)

| Feature | Where | Data it relies on |
| --- | --- | --- |
| Ready today | `engine.ts` (`readyToday`), `lib/hours.ts` | `store_locations.opening_hours` + `timezone` (migration 004), `products.in_stock`, delivery options with `max_days = 0` |
| Delivered cost | `lib/cost.ts`, product tiles, `lowest_delivered` sort | confirmed `delivery_options` with a price |
| My sizes | `lib/fit.ts`, `sf_sizes` cookie, `mysize=1` filter | `product_variants.size` + `in_stock` (partial index in 004) |
| Product page & compare | `lib/products.ts`, `/p/[id]` | `inventory_snapshots` (price history), title similarity across shops |
| Saved & price drops | `components/Saved.tsx` (localStorage), `GET /api/v1/products?ids=` | current price vs. price at save |
| Snap & Find | `/snap`, `POST /api/v1/visual-search`, `lib/ai/visual-search.ts` | Claude vision → shopping terms → normal search; photo not stored |

All of these are also available to native apps through `/api/v1/*`.
