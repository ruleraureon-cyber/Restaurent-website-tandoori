/*
 * Search orchestration:
 *   1. parse the query (rule-based; optional AI interpretation only when the rules understand nothing)
 *   2. retrieve candidate products (Meilisearch if configured, else PostgreSQL)
 *   3. group products by retailer, then apply retailer-level facts from PostgreSQL:
 *      approval, distance to the nearest physical store, verified delivery options, sourced ratings
 *   4. add retailer-name / shop-finding matches, sponsored placements (labelled), sort, paginate, log
 * Nothing is invented: absent delivery data stays absent, unknown stock stays unknown.
 */
import { hasPostgis, one, q } from "../db";
import { env } from "../env";
import { haversineKm } from "../geo";
import { interpretWithAI } from "../ai/interpret";
import { isUnderstood, parseQuery, type ParsedQuery } from "./parser";
import { pgEngine } from "./pg-engine";
import { openLabel, openStatus, type Hours, type OpenStatus } from "../hours";
import { deliveredCost } from "../cost";
import { sizesFor } from "../fit";
import { meiliEngine } from "./meili";
import type { CandidateProduct, DeliverySummary, MerchantResult, ProductPreview, SearchRequest, SearchResponse } from "./types";

const DEFAULT_RADIUS_KM = 40; // ~25 miles
const CITY_RADIUS_KM = 25;

let brandCache: { at: number; names: string[] } | null = null;
export async function knownBrands(): Promise<string[]> {
  if (!brandCache || Date.now() - brandCache.at > 5 * 60_000) {
    const rows = await q<{ brand_name: string }>(
      `SELECT DISTINCT p.brand_name FROM products p JOIN merchants m ON m.id = p.merchant_id
        WHERE p.brand_name IS NOT NULL AND m.status = 'approved' AND length(p.brand_name) BETWEEN 2 AND 40 LIMIT 5000`);
    brandCache = { at: Date.now(), names: rows.map((r) => r.brand_name) };
  }
  return brandCache.names;
}
export function clearBrandCache() { brandCache = null; }

type MerchantRow = {
  id: string; slug: string; business_name: string; description: string; logo_url: string | null; merchant_type: "physical" | "online" | "hybrid";
  price_tier: string | null; is_demo: boolean; approved_at: Date | null; domain: string | null; country: string; category_slugs: string[]; style_tags: string[];
};

/** Approved retailers that sell in, or confirm delivery to, the shopper's country. Enforced here for every engine. */
async function loadMerchants(ids: string[], country: string): Promise<Map<string, MerchantRow>> {
  if (!ids.length) return new Map();
  const rows = await q<MerchantRow>(
    `SELECT m.id, m.slug, m.business_name, m.description, m.logo_url, m.merchant_type, m.price_tier, m.is_demo, m.approved_at, m.country,
            m.category_slugs, m.style_tags,
            (SELECT w.domain FROM merchant_websites w WHERE w.merchant_id = m.id AND w.verified_at IS NOT NULL ORDER BY w.is_primary DESC LIMIT 1) AS domain
       FROM merchants m WHERE m.id = ANY($1::uuid[]) AND m.status = 'approved'
        AND (m.country = $2 OR EXISTS (SELECT 1 FROM delivery_options d WHERE d.merchant_id = m.id AND d.country = $2 AND d.verified))`, [ids, country]);
  return new Map(rows.map((r) => [r.id, r]));
}

async function nearestStores(ids: string[], loc: { lat: number; lng: number } | null, now = new Date()) {
  const out = new Map<string, { km: number; name: string; city: string; postalCode: string; collection: boolean; open: OpenStatus }>();
  if (!loc || !ids.length) return out;
  const postgis = await hasPostgis();
  const dist = postgis
    ? `ST_Distance(s.geog, ST_SetSRID(ST_MakePoint($3, $2), 4326)::geography) / 1000.0`
    : `sf_distance_km($2, $3, s.lat, s.lng)`;
  const rows = await q<{ merchant_id: string; km: number; name: string; city: string; postal_code: string; offers_collection: boolean; opening_hours: Hours; timezone: string }>(
    `SELECT DISTINCT ON (s.merchant_id) s.merchant_id, ${dist} AS km, s.name, s.city, s.postal_code, s.offers_collection, s.opening_hours, s.timezone
       FROM store_locations s WHERE s.merchant_id = ANY($1::uuid[])
      ORDER BY s.merchant_id, km ASC`, [ids, loc.lat, loc.lng]);
  for (const r of rows) out.set(r.merchant_id, { km: Number(r.km), name: r.name, city: r.city, postalCode: r.postal_code, collection: r.offers_collection, open: openStatus(r.opening_hours, r.timezone, now) });
  return out;
}

async function deliveryFor(ids: string[], country: string) {
  const out = new Map<string, (DeliverySummary & { radiusKm: number | null })[]>();
  if (!ids.length) return out;
  const rows = await q<{ merchant_id: string; kind: DeliverySummary["kind"]; min_days: number | null; max_days: number | null; price_minor: number | null; free_over_minor: number | null; currency: string | null; verified: boolean; radius_km: string | null }>(
    `SELECT merchant_id, kind, min_days, max_days, price_minor, free_over_minor, currency, verified, radius_km
       FROM delivery_options WHERE merchant_id = ANY($1::uuid[]) AND country = $2 ORDER BY max_days NULLS LAST`, [ids, country]);
  for (const r of rows) {
    const list = out.get(r.merchant_id) ?? [];
    list.push({ kind: r.kind, minDays: r.min_days, maxDays: r.max_days, priceMinor: r.price_minor, freeOverMinor: r.free_over_minor, currency: r.currency, verified: r.verified, radiusKm: r.radius_km == null ? null : Number(r.radius_km) });
    out.set(r.merchant_id, list);
  }
  return out;
}

async function ratingsFor(ids: string[]) {
  const out = new Map<string, MerchantResult["rating"]>();
  if (!ids.length) return out;
  const rows = await q<{ merchant_id: string; rating: string; review_count: number; source_name: string; source_url: string }>(
    `SELECT DISTINCT ON (merchant_id) merchant_id, rating, review_count, source_name, source_url
       FROM merchant_ratings WHERE merchant_id = ANY($1::uuid[]) AND verified_by IS NOT NULL ORDER BY merchant_id, captured_at DESC`, [ids]);
  for (const r of rows) out.set(r.merchant_id, { value: Number(r.rating), count: r.review_count, source: r.source_name, url: r.source_url });
  return out;
}

async function loadProducts(ids: string[]): Promise<Map<string, ProductPreview & { merchantId: string }>> {
  if (!ids.length) return new Map();
  const rows = await q<any>(
    `SELECT id, merchant_id, title, image_url, price_minor, compare_at_minor, currency, sizes, colours, brand_name, in_stock,
            availability_confidence, last_synced_at, is_demo, category_slugs, gender,
            ARRAY(SELECT DISTINCT upper(v.size) FROM product_variants v WHERE v.product_id = products.id AND v.in_stock AND v.size IS NOT NULL) AS sizes_in_stock
       FROM products WHERE id = ANY($1::uuid[]) AND visibility = 'visible'`, [ids]);
  return new Map(rows.map((r) => [r.id, {
    id: r.id, merchantId: r.merchant_id, title: r.title, imageUrl: r.image_url, priceMinor: r.price_minor, compareAtMinor: r.compare_at_minor,
    currency: r.currency, sizes: r.sizes, colours: r.colours, brand: r.brand_name, inStock: r.in_stock, availabilityConfidence: r.availability_confidence,
    lastSyncedAt: new Date(r.last_synced_at).toISOString(), isDemo: r.is_demo, categories: r.category_slugs, gender: r.gender, sizesInStock: r.sizes_in_stock,
  }]));
}

/** Retailers matched by name / description / tier / style: shop-finding queries and brand-name searches. */
async function merchantMatches(parsed: ParsedQuery, country: string, limit = 40): Promise<{ id: string; score: number }[]> {
  const words = parsed.termGroups.flat().join(" ");
  const params: unknown[] = [country];
  const where = ["m.status = 'approved'", "(m.country = $1 OR EXISTS (SELECT 1 FROM delivery_options d WHERE d.merchant_id = m.id AND d.country = $1))"];
  let score = "0.2";
  if (words) {
    params.push(words);
    where.push(`(m.search_vector @@ plainto_tsquery('simple', $${params.length}) OR m.search_vector @@ plainto_tsquery('english', $${params.length}) OR word_similarity($${params.length}, lower(m.business_name)) >= 0.6)`);
    score = `ts_rank_cd(m.search_vector, plainto_tsquery('simple', $${params.length}) || plainto_tsquery('english', $${params.length})) * 4 + word_similarity($${params.length}, lower(m.business_name))`;
  } else if (!parsed.merchantIntent && !parsed.tier && parsed.categories.length === 0) {
    return [];
  }
  if (parsed.tier === "luxury") where.push("m.price_tier IN ('luxury', 'premium')");
  if (parsed.tier === "budget") where.push("m.price_tier IN ('budget', 'mid')");
  const cats = parsed.categories.filter((c) => c !== "luxury");
  if (cats.length) { params.push(cats); where.push(`m.category_slugs && $${params.length}::text[]`); }
  if (parsed.gender) { params.push(parsed.gender === "men" ? "mens" : parsed.gender === "women" ? "womens" : "kids"); where.push(`$${params.length} = ANY(m.category_slugs)`); }
  params.push(limit);
  return (await q<{ id: string; score: number }>(
    `SELECT m.id, (${score}) AS score FROM merchants m WHERE ${where.join(" AND ")} ORDER BY score DESC LIMIT $${params.length}`, params))
    .map((r) => ({ id: r.id, score: Number(r.score) }));
}

async function previewProductsFor(merchantIds: string[], perMerchant = 4): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!merchantIds.length) return out;
  const rows = await q<{ merchant_id: string; id: string }>(
    `SELECT merchant_id, id FROM (
       SELECT p.merchant_id, p.id, row_number() OVER (PARTITION BY p.merchant_id ORDER BY (p.in_stock IS TRUE) DESC, (p.image_url IS NOT NULL) DESC, p.updated_at DESC) AS rn
         FROM products p WHERE p.merchant_id = ANY($1::uuid[]) AND p.visibility = 'visible') x WHERE rn <= $2`, [merchantIds, perMerchant]);
  for (const r of rows) out.set(r.merchant_id, [...(out.get(r.merchant_id) ?? []), r.id]);
  return out;
}

async function activeSponsors(country: string, parsed: ParsedQuery): Promise<Set<string>> {
  const cats = [...parsed.categories, ...parsed.impliedCategories, ...(parsed.gender ? [parsed.gender === "men" ? "mens" : parsed.gender === "women" ? "womens" : "kids"] : [])];
  const words = parsed.termGroups.flat();
  const rows = await q<{ merchant_id: string }>(
    `SELECT DISTINCT sp.merchant_id FROM sponsored_placements sp JOIN merchants m ON m.id = sp.merchant_id
      WHERE sp.country = $1 AND sp.status = 'active' AND now() BETWEEN sp.starts_at AND sp.ends_at AND m.status = 'approved'
        AND (cardinality(sp.category_slugs) = 0 OR sp.category_slugs && $2::text[] OR sp.keywords && $3::text[])`, [country, cats, words]);
  return new Set(rows.map((r) => r.merchant_id));
}

export async function search(req: SearchRequest): Promise<SearchResponse> {
  const t0 = Date.now();
  const notes: string[] = [];
  const pageSize = Math.min(Math.max(req.pageSize ?? 10, 1), 30);
  const page = Math.max(req.page ?? 1, 1);
  const brands = await knownBrands();
  let parsed = parseQuery(req.query, { brands, country: req.country });
  let aiAssisted = false;

  if (!isUnderstood(parsed) && req.query.trim().length > 2 && env.anthropicKey) {
    const ai = await interpretWithAI(req.query, req.country).catch(() => null);
    if (ai) { parsed = { ...parseQuery(ai, { brands, country: req.country }), raw: req.query }; aiAssisted = true; notes.push(`Interpreted as “${ai}”.`); }
  }

  // Location: an explicit place in the query wins over the saved location.
  let loc = req.location ?? null;
  if (parsed.place) {
    if (parsed.place.country !== req.country) notes.push(`${parsed.place.label} is outside the selected country, so results are for ${req.country === "GB" ? "the UK" : "the USA"}.`);
    else loc = { lat: parsed.place.lat, lng: parsed.place.lng, label: parsed.place.label };
  }
  const wantsNearby = parsed.nearMe || !!parsed.place || parsed.merchantType === "physical";
  if (parsed.nearMe && !loc) notes.push("Share your location or enter a postcode / ZIP to see shops near you.");
  const radiusKm = req.filters?.radiusKm ?? (parsed.place ? CITY_RADIUS_KM : DEFAULT_RADIUS_KM);

  // 1. product candidates
  const engine = env.meiliHost ? meiliEngine : pgEngine;
  let candidates: CandidateProduct[] = [];
  const productQuery = !parsed.merchantIntent || parsed.termGroups.length > 0 || parsed.colours.length > 0;
  if (productQuery) {
    try {
      candidates = await engine.findProducts(parsed, req, 400);
    } catch (e) {
      if (engine.name === "meilisearch") {
        console.error("[search] Meilisearch failed, falling back to PostgreSQL", e);
        candidates = await pgEngine.findProducts(parsed, req, 400);
      } else throw e;
    }
  }

  // 2. group by merchant
  const byMerchant = new Map<string, { score: number; productIds: string[] }>();
  for (const c of candidates) {
    const g = byMerchant.get(c.merchantId) ?? { score: 0, productIds: [] };
    g.score = Math.max(g.score, c.score);
    g.productIds.push(c.id);
    byMerchant.set(c.merchantId, g);
  }
  // Shop-finding / name matches (only add when the query is about shops, or names a shop).
  const merchantHits = await merchantMatches(parsed, req.country);
  const merchantOnly = new Set<string>();
  for (const h of merchantHits) {
    const strongName = h.score >= 0.6;
    if (byMerchant.has(h.id)) byMerchant.get(h.id)!.score += Math.min(h.score, 1) * 0.5;
    else if (parsed.merchantIntent || strongName || candidates.length === 0 && !productQuery) {
      byMerchant.set(h.id, { score: h.score * 0.8, productIds: [] });
      merchantOnly.add(h.id);
    }
  }

  const ids = [...byMerchant.keys()];
  const [merchants, stores, delivery, ratings, sponsors] = await Promise.all([
    loadMerchants(ids, req.country), nearestStores(ids, loc, req.now), deliveryFor(ids, req.country), ratingsFor(ids), activeSponsors(req.country, parsed),
  ]);

  // 3. retailer-level filters
  const f = req.filters ?? {};
  const types = f.merchantTypes?.length ? f.merchantTypes : parsed.merchantType === "online" ? ["online", "hybrid"] : parsed.merchantType === "physical" ? ["physical", "hybrid"] : null;
  // "today" / "same day" means: walk into a nearby shop that is open today and has it in stock, or confirmed same-day delivery.
  const readyToday = !!f.readyToday || parsed.delivery?.maxDays === 0;
  const deliveryWanted = readyToday ? undefined : f.delivery ?? (parsed.delivery?.collection ? "collection" : parsed.delivery?.maxDays != null ? "next_day" : parsed.delivery?.free ? "any_verified" : undefined);
  const maxDays = readyToday ? null : parsed.delivery?.maxDays ?? (f.delivery === "next_day" ? 1 : null);
  if (readyToday && !loc) notes.push("Add your postcode / ZIP to include shops near you that are open today. Showing confirmed same-day delivery only.");

  const results: MerchantResult[] = [];
  const usableBy = new Map<string, DeliverySummary[]>();
  for (const id of ids) {
    const m = merchants.get(id);
    if (!m) continue;
    if (types && !types.includes(m.merchant_type)) continue;
    const store = stores.get(id) ?? null;
    if (wantsNearby && loc && (!store || store.km > radiusKm)) continue;
    const opts = delivery.get(id) ?? [];
    const usable = opts.filter((o) => o.verified && (o.kind !== "local_delivery" || (store && o.radiusKm != null && store.km <= o.radiusKm)));
    const sameDay = usable.some((o) => o.kind !== "store_collection" && o.maxDays === 0);
    const walkIn = !!(loc && store && store.km <= radiusKm && (store.open.openNow || store.open.openLaterToday));
    if (readyToday && !sameDay && !walkIn) continue;
    if (deliveryWanted === "collection") {
      const hasCollection = opts.some((o) => o.kind === "store_collection" && o.verified) && (!loc || (store && store.collection && store.km <= radiusKm));
      if (!hasCollection) continue;
    } else if (deliveryWanted === "next_day" || maxDays != null) {
      if (!usable.some((o) => o.kind !== "store_collection" && o.maxDays != null && o.maxDays <= (maxDays ?? 1))) continue;
    } else if (deliveryWanted === "any_verified") {
      if (!usable.some((o) => o.kind !== "store_collection" && (!parsed.delivery?.free || o.priceMinor === 0 || o.freeOverMinor != null))) continue;
    }
    const g = byMerchant.get(id)!;
    const fastest = usable.filter((o) => o.kind !== "store_collection" && o.maxDays != null).map((o) => o.maxDays!).sort((a, b) => a - b)[0] ?? null;
    let score = g.score;
    if (loc && store) score += Math.max(0, 0.6 - store.km / 100);
    results.push({
      id, slug: m.slug, name: m.business_name, domain: m.domain, description: m.description, logoUrl: m.logo_url, merchantType: m.merchant_type,
      priceTier: m.price_tier, isDemo: m.is_demo, distanceKm: store ? store.km : null,
      nearestStore: store ? { name: store.name, city: store.city, postalCode: store.postalCode } : null,
      products: [], matchCount: g.productIds.length, lowestPriceMinor: null, currency: null,
      delivery: opts.map(({ radiusKm: _r, ...o }) => o), fastestVerifiedDays: fastest, rating: ratings.get(id) ?? null,
      sponsored: false, approvedAt: m.approved_at ? new Date(m.approved_at).toISOString() : null, score,
      openLabel: store ? openLabel(store.open) : null, openNow: store && store.open.known ? store.open.openNow : null,
      readyToday: sameDay || walkIn, lowestDeliveredMinor: null,
    });
    usableBy.set(id, usable);
  }

  // 4. product previews (matching products first; otherwise the shop's own highlights)
  const previewIds = await previewProductsFor(results.filter((r) => r.matchCount === 0).map((r) => r.id));
  const allProductIds = results.flatMap((r) => (r.matchCount ? byMerchant.get(r.id)!.productIds : previewIds.get(r.id) ?? []));
  const products = await loadProducts(allProductIds);
  const facets = { brands: new Map<string, number>(), colours: new Map<string, number>(), sizes: new Map<string, number>(), merchantTypes: {} as Record<string, number> };
  for (const r of results) {
    let list = (r.matchCount ? byMerchant.get(r.id)!.productIds : previewIds.get(r.id) ?? []).map((pid) => products.get(pid)).filter(Boolean) as ProductPreview[];
    const usable = usableBy.get(r.id) ?? [];
    for (const p of list) {
      const d = deliveredCost(p.priceMinor, p.currency, usable);
      p.deliveredMinor = d?.totalMinor ?? null;
      p.deliveryDays = d?.maxDays ?? null;
      if (req.fit) {
        const want = sizesFor(req.fit, p.categories ?? [], p.gender ?? null);
        p.yourSize = want.find((s) => (p.sizesInStock ?? []).includes(s)) ?? null;
      }
    }
    // "Today" only counts products the retailer reports in stock; unknown stock is not good enough.
    if (readyToday && r.matchCount) list = list.filter((p) => p.inStock === true);
    if (f.mySize && req.fit && r.matchCount) list = list.filter((p) => p.yourSize);
    if (r.matchCount && list.length === 0) { r.matchCount = 0; r.products = []; continue; }
    r.matchCount = r.matchCount ? list.length : 0;
    r.products = list.slice(0, 6);
    const priced = list.filter((p) => p.currency === (req.country === "GB" ? "GBP" : "USD"));
    if (r.matchCount && priced.length) {
      r.lowestPriceMinor = Math.min(...priced.map((p) => p.priceMinor)); r.currency = priced[0].currency;
      const delivered = priced.map((p) => p.deliveredMinor).filter((v): v is number => v != null);
      r.lowestDeliveredMinor = delivered.length ? Math.min(...delivered) : null;
    }
    facets.merchantTypes[r.merchantType] = (facets.merchantTypes[r.merchantType] ?? 0) + 1;
    if (r.matchCount) for (const p of list) {
      if (p.brand) facets.brands.set(p.brand, (facets.brands.get(p.brand) ?? 0) + 1);
      for (const c of p.colours) facets.colours.set(c, (facets.colours.get(c) ?? 0) + 1);
      for (const s of p.sizes) facets.sizes.set(s, (facets.sizes.get(s) ?? 0) + 1);
    }
  }
  // Drop product-search merchants whose matching products all disappeared (e.g. hidden since indexing).
  const finalResults = results.filter((r) => r.matchCount > 0 || merchantOnly.has(r.id));

  // 5. sort
  const sort = req.sort ?? (wantsNearby && loc ? "nearest" : "relevance");
  const inf = Number.POSITIVE_INFINITY;
  const sorters: Record<string, (a: MerchantResult, b: MerchantResult) => number> = {
    relevance: (a, b) => b.score - a.score,
    nearest: (a, b) => (a.distanceKm ?? inf) - (b.distanceKm ?? inf) || b.score - a.score,
    fastest_delivery: (a, b) => (a.fastestVerifiedDays ?? inf) - (b.fastestVerifiedDays ?? inf) || b.score - a.score,
    lowest_price: (a, b) => (a.lowestPriceMinor ?? inf) - (b.lowestPriceMinor ?? inf) || b.score - a.score,
    lowest_delivered: (a, b) => (a.lowestDeliveredMinor ?? inf) - (b.lowestDeliveredMinor ?? inf) || b.score - a.score,
    highest_rating: (a, b) => (b.rating?.value ?? -1) - (a.rating?.value ?? -1) || b.score - a.score,
    recent: (a, b) => (b.approvedAt ?? "").localeCompare(a.approvedAt ?? ""),
  };
  finalResults.sort(sorters[sort] ?? sorters.relevance);
  if (sort === "nearest" && !loc) notes.push("Add a location to sort by distance.");
  if (sort === "highest_rating") notes.push("Only ratings from a cited source are shown; unrated shops are listed last.");

  // Sponsored: at most one, must itself match the search, always labelled.
  const sponsored = finalResults.filter((r) => sponsors.has(r.id) && r.matchCount > 0).slice(0, 1).map((r) => ({ ...r, sponsored: true }));

  const total = finalResults.length;
  const pageResults = finalResults.slice((page - 1) * pageSize, page * pageSize);
  const location = loc ? { lat: loc.lat, lng: loc.lng, label: loc.label } : null;

  // 6. suggestions for refinement / empty states
  const suggestions: string[] = [];
  if (total === 0) {
    if (parsed.priceMaxMinor != null) suggestions.push(req.query.replace(/\b(under|below|less than|up to)\s*[£$]?\s*\d+\S*/i, "").trim());
    if (parsed.sizes.length) suggestions.push(req.query.replace(/\b(size|uk|us|eu)\s*\S+/i, "").trim());
    if (parsed.delivery) suggestions.push(req.query.replace(/\b(available\s+)?(tomorrow|today|next[- ]day|same[- ]day)\b/i, "").trim());
    if (parsed.productTypes.length) suggestions.push(parsed.productTypes[0]);
  } else if (parsed.productTypes.length && !parsed.gender) {
    suggestions.push(`men's ${req.query}`, `women's ${req.query}`);
  }

  let searchEventId: string | null = null;
  const tookMs = Date.now() - t0;
  if (req.log !== false && req.query.trim()) {
    const ev = await one<{ id: string }>(
      `INSERT INTO search_events (query, parsed, country, postal_area, result_merchants, result_products, engine, took_ms)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [req.query.slice(0, 200), JSON.stringify({ ...parsed, place: parsed.place?.label ?? null }), req.country, req.location?.postalArea ?? null, total,
        finalResults.reduce((n, r) => n + r.matchCount, 0), engine.name, tookMs]);
    searchEventId = ev!.id;
    const shown = [...sponsored.map((r) => ({ r, s: true })), ...pageResults.map((r) => ({ r, s: false }))];
    if (shown.length) {
      const seen = new Set<string>();
      const rows = shown.filter(({ r }) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
      await q(`INSERT INTO search_impressions (search_event_id, merchant_id, position, sponsored)
               SELECT $1, x.mid, x.pos, x.sp FROM unnest($2::uuid[], $3::int[], $4::bool[]) AS x(mid, pos, sp) ON CONFLICT DO NOTHING`,
        [searchEventId, rows.map((x) => x.r.id), rows.map((_, i) => i + 1), rows.map((x) => x.s)]);
    }
  }

  const top = (m: Map<string, number>, n = 12) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
  return {
    query: req.query, parsed, country: req.country, engine: engine.name, aiAssisted, location, notes: [...new Set(notes)], sponsored,
    results: pageResults, total, page, pageSize, searchEventId, tookMs: Date.now() - t0,
    facets: { brands: top(facets.brands), colours: top(facets.colours), sizes: top(facets.sizes, 20), merchantTypes: facets.merchantTypes },
    suggestions: [...new Set(suggestions.filter((s) => s && s.toLowerCase() !== req.query.toLowerCase()))].slice(0, 4),
  };
}

export { haversineKm };
