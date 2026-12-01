/*
 * Catalogue synchronisation. One run = fetch the authorised source, normalise, then in a single
 * transaction: upsert products and variants, snapshot price/stock changes, and remove products the
 * source no longer lists. Runs are logged in sync_runs; failures back off exponentially and pause
 * the integration after repeated errors. Product URLs must stay on the merchant's verified domain.
 */
import type { PoolClient } from "pg";
import { oneSystem, tx } from "../db";
import { decryptSecret } from "../crypto";
import { reindexMerchant } from "../search/meili";
import { clearBrandCache } from "../search/engine";
import { fetchCatalogue } from "./platforms";
import type { FetchResult, IntegrationKind, NormProduct } from "./types";

const SYSTEM = { role: "system" as const };
const MASS_DELETE_RATIO = 0.5;  // refuse to delete more than half of a catalogue (>20 items) in one run
const MAX_FAILURES_BEFORE_PAUSE = 5;

function onDomain(url: string, domain: string): boolean {
  try {
    const h = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    return h === domain || h.endsWith(`.${domain}`);
  } catch { return false; }
}
const httpsOrNull = (u: string | null) => (u && /^https:\/\//i.test(u) ? u.slice(0, 1000) : u && u.startsWith("/") ? u : null);

type Integration = {
  id: string; merchant_id: string; kind: IntegrationKind; feed_url: string; credentials_encrypted: string | null; settings: Record<string, unknown>;
  sync_interval_minutes: number; consecutive_failures: number; country: string; is_demo: boolean; site_url: string | null; domain: string | null;
};

export async function loadIntegration(id: string): Promise<Integration | null> {
  return tx(SYSTEM, async (c) => (await c.query<Integration>(
    `SELECT i.id, i.merchant_id, i.kind, i.feed_url, i.credentials_encrypted, i.settings, i.sync_interval_minutes, i.consecutive_failures,
            m.country, m.is_demo, w.url AS site_url, w.domain
       FROM merchant_integrations i JOIN merchants m ON m.id = i.merchant_id
       LEFT JOIN LATERAL (SELECT url, domain FROM merchant_websites w WHERE w.merchant_id = m.id AND w.verified_at IS NOT NULL ORDER BY is_primary DESC LIMIT 1) w ON true
      WHERE i.id = $1`, [id])).rows[0] ?? null);
}

export type SyncSummary = { runId: string; status: "succeeded" | "partial" | "failed"; fetched: number; created: number; updated: number; deleted: number; skipped: number; error?: string; warnings: string[] };

/** Applies a fetched catalogue to the database. Exposed separately so seeds/tests can feed fixtures through the same path. */
export async function applyCatalogue(c: PoolClient, integ: Pick<Integration, "id" | "merchant_id" | "country" | "is_demo" | "domain">, runId: string, result: FetchResult) {
  const log: string[] = [...result.warnings.slice(0, 50)];
  let created = 0, updated = 0, skipped = 0, deleted = 0;
  const seen: string[] = [];
  const domain = integ.domain;
  for (const p of result.products as NormProduct[]) {
    if (!domain || !onDomain(p.url, domain)) { skipped++; if (log.length < 100) log.push(`${p.externalId}: link is not on the verified domain ${domain ?? "(none)"}; skipped`); continue; }
    if (!p.title.trim() || p.priceMinor < 0) { skipped++; continue; }
    if (!["GBP", "USD", "EUR"].includes(p.currency)) { skipped++; if (log.length < 100) log.push(`${p.externalId}: unsupported currency ${p.currency}`); continue; }
    seen.push(p.externalId);
    let brandId: number | null = null;
    if (p.brand) {
      const slug = p.brand.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
      if (slug) brandId = (await c.query<{ id: number }>(
        `INSERT INTO brands (name, slug) VALUES ($1,$2) ON CONFLICT (slug) DO UPDATE SET name = brands.name RETURNING id`, [p.brand.slice(0, 100), slug])).rows[0].id;
    }
    const prev = (await c.query<{ id: string; price_minor: number; in_stock: boolean | null }>(
      "SELECT id, price_minor, in_stock FROM products WHERE merchant_id = $1 AND external_id = $2", [integ.merchant_id, p.externalId])).rows[0];
    const row = (await c.query<{ id: string; inserted: boolean }>(
      `INSERT INTO products (merchant_id, integration_id, external_id, title, description, product_url, image_url, brand_id, brand_name, category_slugs, gender,
                             colours, sizes, materials, style_tags, price_minor, compare_at_minor, currency, country, in_stock, availability_confidence, is_demo, last_synced_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22, now())
       ON CONFLICT (merchant_id, external_id) DO UPDATE SET
         integration_id = EXCLUDED.integration_id, title = EXCLUDED.title, description = EXCLUDED.description, product_url = EXCLUDED.product_url,
         image_url = EXCLUDED.image_url, brand_id = EXCLUDED.brand_id, brand_name = EXCLUDED.brand_name, category_slugs = EXCLUDED.category_slugs,
         gender = EXCLUDED.gender, colours = EXCLUDED.colours, sizes = EXCLUDED.sizes, materials = EXCLUDED.materials, style_tags = EXCLUDED.style_tags,
         price_minor = EXCLUDED.price_minor, compare_at_minor = EXCLUDED.compare_at_minor, currency = EXCLUDED.currency, in_stock = EXCLUDED.in_stock,
         availability_confidence = EXCLUDED.availability_confidence, last_synced_at = now()
       RETURNING id, (xmax = 0) AS inserted`,
      [integ.merchant_id, integ.id, p.externalId.slice(0, 200), p.title, p.description, p.url.slice(0, 2000), httpsOrNull(p.imageUrl), brandId, p.brand,
        p.categories, p.gender, p.colours.slice(0, 20), p.sizes.slice(0, 60), p.materials.slice(0, 10), p.styleTags.slice(0, 10), p.priceMinor, p.compareAtMinor,
        p.currency, integ.country, p.inStock, p.inStock === null ? "unknown" : result.source === "firecrawl" ? "crawl" : "feed", integ.is_demo])).rows[0];
    if (row.inserted) created++; else updated++;
    if (!prev || prev.price_minor !== p.priceMinor || prev.in_stock !== p.inStock) {
      await c.query("INSERT INTO inventory_snapshots (product_id, sync_run_id, in_stock, price_minor) VALUES ($1,$2,$3,$4)", [row.id, runId, p.inStock, p.priceMinor]);
    }
    await c.query("DELETE FROM product_variants WHERE product_id = $1", [row.id]);
    const vs = p.variants.slice(0, 200);
    if (vs.length) {
      await c.query(
        `INSERT INTO product_variants (product_id, external_id, title, sku, size, colour, price_minor, in_stock, inventory_quantity)
         SELECT $1, * FROM unnest($2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::int[], $8::bool[], $9::int[]) ON CONFLICT DO NOTHING`,
        [row.id, vs.map((v) => v.externalId.slice(0, 200)), vs.map((v) => v.title ?? null), vs.map((v) => v.sku ?? null), vs.map((v) => v.size ?? null),
          vs.map((v) => v.colour ?? null), vs.map((v) => v.priceMinor), vs.map((v) => v.inStock), vs.map((v) => (v.quantity == null || !Number.isFinite(v.quantity) ? null : Math.trunc(v.quantity)))]);
    }
  }
  // Deletions: products from this integration that the source no longer lists.
  const existing = Number((await c.query<{ n: string }>("SELECT count(*) n FROM products WHERE integration_id = $1", [integ.id])).rows[0].n);
  const gone = Number((await c.query<{ n: string }>("SELECT count(*) n FROM products WHERE integration_id = $1 AND NOT (external_id = ANY($2::text[]))", [integ.id, seen])).rows[0].n);
  let partial = skipped > 0 && seen.length === 0;
  if (gone > 0) {
    if (existing > 20 && gone / existing > MASS_DELETE_RATIO) {
      partial = true;
      log.push(`Safety stop: the source no longer lists ${gone} of ${existing} products. Nothing was removed; check the feed, then sync again.`);
    } else {
      deleted = (await c.query("DELETE FROM products WHERE integration_id = $1 AND NOT (external_id = ANY($2::text[]))", [integ.id, seen])).rowCount ?? 0;
    }
  }
  return { created, updated, deleted, skipped, log, partial };
}

export async function runSync(integrationId: string, trigger: "manual" | "scheduled" | "seed", prefetched?: FetchResult): Promise<SyncSummary> {
  const integ = await loadIntegration(integrationId);
  if (!integ) throw new Error("Integration not found");
  const run = await tx(SYSTEM, async (c) => (await c.query<{ id: string }>(
    "INSERT INTO sync_runs (integration_id, merchant_id, trigger) VALUES ($1,$2,$3) RETURNING id", [integ.id, integ.merchant_id, trigger])).rows[0]);
  try {
    if (!integ.domain || !integ.site_url) throw new Error("The merchant website must be verified before products can be synchronised");
    const result = prefetched ?? await fetchCatalogue({
      kind: integ.kind, feedUrl: integ.feed_url, currency: integ.country === "GB" ? "GBP" : "USD", siteOrigin: integ.site_url,
      credentials: integ.credentials_encrypted ? decryptSecret(integ.credentials_encrypted) : null, settings: integ.settings,
    });
    if (result.products.length === 0) throw new Error(`The source returned no products${result.warnings[0] ? ` (${result.warnings[0]})` : ""}`);
    const applied = await tx(SYSTEM, (c) => applyCatalogue(c, integ, run.id, result));
    const status = applied.partial || applied.skipped > 0 ? "partial" : "succeeded";
    await tx(SYSTEM, async (c) => {
      await c.query(`UPDATE sync_runs SET status=$2, finished_at=now(), fetched=$3, created=$4, updated=$5, deleted=$6, skipped=$7, log=$8 WHERE id=$1`,
        [run.id, status, result.products.length, applied.created, applied.updated, applied.deleted, applied.skipped, JSON.stringify(applied.log)]);
      await c.query(`UPDATE merchant_integrations SET status='active', consecutive_failures=0, last_synced_at=now(),
                       next_sync_at = now() + make_interval(mins => sync_interval_minutes) WHERE id=$1`, [integ.id]);
    });
    await reindexMerchant(integ.merchant_id).catch((e) => console.error("[sync] search reindex failed", e));
    clearBrandCache();
    return { runId: run.id, status, fetched: result.products.length, created: applied.created, updated: applied.updated, deleted: applied.deleted, skipped: applied.skipped, warnings: applied.log };
  } catch (e) {
    const msg = (e as Error).message.slice(0, 500);
    await tx(SYSTEM, async (c) => {
      await c.query("UPDATE sync_runs SET status='failed', finished_at=now(), error=$2 WHERE id=$1", [run.id, msg]);
      // Exponential backoff: 15 min, 30, 60, 120... then pause and surface to the merchant/admin.
      await c.query(`UPDATE merchant_integrations SET consecutive_failures = consecutive_failures + 1,
                       status = CASE WHEN consecutive_failures + 1 >= $2 THEN 'error' ELSE status END,
                       next_sync_at = now() + make_interval(mins => LEAST(1440, 15 * power(2, consecutive_failures)::int)) WHERE id=$1`,
        [integ.id, MAX_FAILURES_BEFORE_PAUSE]);
    });
    return { runId: run.id, status: "failed", fetched: 0, created: 0, updated: 0, deleted: 0, skipped: 0, error: msg, warnings: [] };
  }
}

/** Claims and runs due integrations. Safe to run on several workers (SKIP LOCKED). */
export async function runDueSyncs(max = 10): Promise<SyncSummary[]> {
  const out: SyncSummary[] = [];
  for (let i = 0; i < max; i++) {
    const claimed = await tx(SYSTEM, async (c) => (await c.query<{ id: string }>(
      `UPDATE merchant_integrations SET next_sync_at = now() + interval '30 minutes'
        WHERE id = (SELECT i.id FROM merchant_integrations i JOIN merchants m ON m.id = i.merchant_id
                     WHERE i.status = 'active' AND i.next_sync_at <= now() AND m.status = 'approved'
                     ORDER BY i.next_sync_at FOR UPDATE SKIP LOCKED LIMIT 1)
        RETURNING id`)).rows[0]);
    if (!claimed) break;
    out.push(await runSync(claimed.id, "scheduled"));
  }
  return out;
}

export async function latestRun(integrationId: string) {
  return oneSystem("SELECT * FROM sync_runs WHERE integration_id = $1 ORDER BY started_at DESC LIMIT 1", [integrationId]);
}
