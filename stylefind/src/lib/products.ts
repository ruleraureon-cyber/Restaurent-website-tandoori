/*
 * Product detail, price history and cross-shop alternatives. All figures come from retailers'
 * catalogues and our own sync snapshots; history only covers the period STYLEFIND has tracked.
 */
import { hasPostgis, one, q } from "./db";
import { deliveredCost } from "./cost";
import { openLabel, openStatus, type Hours } from "./hours";
import { sizesFor, type FitProfile } from "./fit";
import type { Country } from "./money";
import type { DeliverySummary } from "./search/types";
import type { Loc } from "./prefs";
import { PRODUCT_TYPES } from "./search/vocabulary";

const CUR = (c: Country) => (c === "GB" ? "GBP" : "USD");

export async function productDetail(id: string, country: Country, loc: Loc | null, fit: FitProfile | null) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const p = await one<any>(
    `SELECT p.*, m.slug AS merchant_slug, m.business_name, m.merchant_type, m.is_demo AS merchant_demo, m.country AS merchant_country,
            (SELECT domain FROM merchant_websites w WHERE w.merchant_id = m.id AND w.verified_at IS NOT NULL LIMIT 1) AS domain
       FROM products p JOIN merchants m ON m.id = p.merchant_id
      WHERE p.id = $1 AND p.visibility = 'visible' AND m.status = 'approved'`, [id]);
  if (!p) return null;
  const [variants, history, delivery, stores] = await Promise.all([
    q<{ size: string | null; colour: string | null; in_stock: boolean | null; price_minor: number }>(
      "SELECT size, colour, in_stock, price_minor FROM product_variants WHERE product_id=$1 ORDER BY colour NULLS LAST, id", [id]),
    q<{ day: string; price_minor: number }>(
      `SELECT to_char(date_trunc('day', captured_at), 'YYYY-MM-DD') AS day, min(price_minor)::int AS price_minor FROM inventory_snapshots
        WHERE product_id=$1 AND price_minor IS NOT NULL AND captured_at > now() - interval '180 days' GROUP BY 1 ORDER BY 1`, [id]),
    q<DeliverySummary & { radius_km: string | null }>(
      `SELECT kind, min_days AS "minDays", max_days AS "maxDays", price_minor AS "priceMinor", free_over_minor AS "freeOverMinor", currency, verified, radius_km
         FROM delivery_options WHERE merchant_id=$1 AND country=$2 AND verified`, [p.merchant_id, country]),
    q<any>(`SELECT name, city, postal_code, lat, lng, opening_hours, timezone, offers_collection FROM store_locations WHERE merchant_id=$1`, [p.merchant_id]),
  ]);
  // Nearest store and its opening status
  let nearest: null | { name: string; city: string; km: number | null; open: string | null; openNow: boolean | null; collection: boolean } = null;
  const now = new Date();
  for (const s of stores) {
    const km = loc ? (await one<{ km: number }>("SELECT sf_distance_km($1,$2,$3,$4) AS km", [loc.lat, loc.lng, s.lat, s.lng]))!.km : null;
    if (!nearest || (km != null && (nearest.km == null || km < nearest.km))) {
      const st = openStatus(s.opening_hours as Hours, s.timezone, now);
      nearest = { name: s.name, city: s.city, km, open: openLabel(st), openNow: st.known ? st.openNow : null, collection: s.offers_collection };
    }
  }
  const usable = delivery.filter((d) => d.kind !== "local_delivery" || (nearest?.km != null && d.radius_km != null && nearest.km <= Number(d.radius_km)));
  const delivered = deliveredCost(p.price_minor, p.currency, usable);
  // Fastest confirmed option, when it differs from the cheapest.
  const fastestOpt = usable.filter((d) => d.kind !== "store_collection" && d.maxDays != null && d.priceMinor != null).sort((a, b) => a.maxDays! - b.maxDays!)[0];
  const fastest = fastestOpt ? deliveredCost(p.price_minor, p.currency, [fastestOpt]) : null;
  const sizesInStock = [...new Set(variants.filter((v) => v.in_stock && v.size).map((v) => v.size!.toUpperCase()))];
  const yourSize = fit ? sizesFor(fit, p.category_slugs, p.gender).find((s) => sizesInStock.includes(s)) ?? null : null;
  const wantedSizes = fit ? sizesFor(fit, p.category_slugs, p.gender) : [];

  const alternatives = await alternativesFor(p, country, loc);
  const prices = history.map((h) => h.price_minor);
  return {
    product: p, variants, sizesInStock, yourSize, wantedSizes, delivery, delivered, nearest,
    fastest: fastest && delivered && (fastest.maxDays ?? 99) < (delivered.maxDays ?? 99) ? fastest : null,
    history, historyLow: prices.length ? Math.min(...prices) : null, historyHigh: prices.length ? Math.max(...prices) : null,
    alternatives, cheaperElsewhere: alternatives.filter((a) => a.currency === p.currency && a.price_minor < p.price_minor).length,
  };
}

/** Same kind of item from OTHER approved shops serving this country, ranked by title similarity. */
async function alternativesFor(p: any, country: Country, loc: Loc | null) {
  const title = String(p.title).toLowerCase();
  const type = PRODUCT_TYPES.find((g) => g.terms.some((t) => new RegExp(`(^|[^a-z])${t}([^a-z]|$)`).test(title)));
  const terms = type ? type.terms.filter((t) => !t.includes(" ")) : [];
  const postgis = await hasPostgis();
  const dist = loc ? (postgis
    ? `(SELECT min(ST_Distance(s.geog, ST_SetSRID(ST_MakePoint($6,$5),4326)::geography))/1000.0 FROM store_locations s WHERE s.merchant_id = m.id)`
    : `(SELECT min(sf_distance_km($5,$6,s.lat,s.lng)) FROM store_locations s WHERE s.merchant_id = m.id)`)
    : "(CASE WHEN false THEN $5::float8 + $6::float8 END)"; // keeps $5/$6 typed when there is no location
  return q<any>(
    `SELECT a.id, a.title, a.image_url, a.price_minor, a.currency, a.in_stock, m.business_name, m.slug, m.merchant_type, a.is_demo,
            ${dist} AS km, similarity(lower(a.title), $2) AS sim
       FROM products a JOIN merchants m ON m.id = a.merchant_id
      WHERE a.merchant_id <> $1 AND a.visibility = 'visible' AND m.status = 'approved'
        AND (m.country = $3 OR EXISTS (SELECT 1 FROM delivery_options d WHERE d.merchant_id = m.id AND d.country = $3 AND d.verified))
        AND (cardinality($4::text[]) = 0 OR EXISTS (SELECT 1 FROM unnest($4::text[]) t WHERE a.search_vector @@ (to_tsquery('english', t) || to_tsquery('simple', t))))
        AND (cardinality($4::text[]) > 0 OR lower(a.title) % $2)
        AND (a.gender IS NULL OR $7::text IS NULL OR a.gender = $7 OR a.gender = 'unisex')
      ORDER BY sim DESC, a.price_minor ASC LIMIT 8`,
    [p.merchant_id, title, country, terms, loc?.lat ?? 0, loc?.lng ?? 0, p.gender === "unisex" ? null : p.gender]);
}

/** For the Saved list: current price, stock and the lowest tracked price. */
export async function productsByIds(ids: string[]) {
  const clean = ids.filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 100);
  if (!clean.length) return [];
  return q<any>(
    `SELECT p.id, p.title, p.image_url, p.price_minor, p.compare_at_minor, p.currency, p.in_stock, p.last_synced_at, p.is_demo,
            m.business_name, m.slug,
            (SELECT min(price_minor) FROM inventory_snapshots s WHERE s.product_id = p.id) AS lowest_tracked_minor
       FROM products p JOIN merchants m ON m.id = p.merchant_id
      WHERE p.id = ANY($1::uuid[]) AND p.visibility = 'visible' AND m.status = 'approved'`, [clean]);
}
