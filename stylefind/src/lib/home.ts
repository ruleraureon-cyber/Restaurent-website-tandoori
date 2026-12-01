/* Homepage sections. Every section is a real query over approved merchants; empty sections are hidden. */
import { hasPostgis, q } from "./db";
import type { Country } from "./money";
import type { Loc } from "./prefs";

export type ShopCard = { id: string; slug: string; name: string; description: string; logo_url: string | null; merchant_type: "physical" | "online" | "hybrid"; is_demo: boolean; domain: string | null; city: string | null; km: number | null; image: string | null; fastest: number | null };

const BASE = `
  SELECT m.id, m.slug, m.business_name AS name, m.description, m.logo_url, m.merchant_type, m.is_demo,
         (SELECT w.domain FROM merchant_websites w WHERE w.merchant_id=m.id AND w.verified_at IS NOT NULL LIMIT 1) AS domain,
         (SELECT s.city FROM store_locations s WHERE s.merchant_id=m.id ORDER BY s.created_at LIMIT 1) AS city,
         NULL::float AS km,
         (SELECT p.image_url FROM products p WHERE p.merchant_id=m.id AND p.visibility='visible' AND p.image_url IS NOT NULL ORDER BY (p.in_stock IS TRUE) DESC, p.updated_at DESC LIMIT 1) AS image,
         (SELECT min(d.max_days) FROM delivery_options d WHERE d.merchant_id=m.id AND d.verified AND d.country=$1 AND d.kind IN ('national_shipping','international_shipping')) AS fastest
    FROM merchants m WHERE m.status='approved' AND (m.country=$1 OR EXISTS (SELECT 1 FROM delivery_options d WHERE d.merchant_id=m.id AND d.country=$1))`;

export async function homeSections(country: Country, loc: Loc | null) {
  const run = (extra: string, order: string, params: unknown[] = []) => q<ShopCard>(`${BASE} ${extra} ORDER BY ${order} LIMIT 8`, [country, ...params]);
  let nearby: ShopCard[] = [];
  if (loc) {
    const postgis = await hasPostgis();
    const dist = postgis ? "ST_Distance(s.geog, ST_SetSRID(ST_MakePoint($3,$2),4326)::geography)/1000.0" : "sf_distance_km($2,$3,s.lat,s.lng)";
    nearby = await q<ShopCard>(
      `SELECT x.* FROM (SELECT DISTINCT ON (m.id) m.id, m.slug, m.business_name AS name, m.description, m.logo_url, m.merchant_type, m.is_demo,
              (SELECT w.domain FROM merchant_websites w WHERE w.merchant_id=m.id AND w.verified_at IS NOT NULL LIMIT 1) AS domain, s.city, ${dist} AS km,
              (SELECT p.image_url FROM products p WHERE p.merchant_id=m.id AND p.visibility='visible' AND p.image_url IS NOT NULL LIMIT 1) AS image, NULL::int AS fastest
         FROM merchants m JOIN store_locations s ON s.merchant_id=m.id WHERE m.status='approved' AND s.country=$1 ORDER BY m.id, km) x
        WHERE x.km < 60 ORDER BY x.km LIMIT 8`, [country, loc.lat, loc.lng]);
  }
  const [popular, online, hybrid, fast, featured, recent] = await Promise.all([
    run("", "(SELECT count(*) FROM referral_clicks r WHERE r.merchant_id=m.id AND r.created_at > now() - interval '30 days') DESC, m.approved_at DESC"),
    run("AND m.merchant_type='online'", "m.approved_at DESC"),
    run("AND m.merchant_type='hybrid'", "m.approved_at DESC"),
    run("AND EXISTS (SELECT 1 FROM delivery_options d WHERE d.merchant_id=m.id AND d.verified AND d.country=$1 AND d.kind IN ('national_shipping','international_shipping','local_delivery') AND d.max_days <= 1)", "m.approved_at DESC"),
    run("AND m.plan IN ('standard','premium')", "CASE m.plan WHEN 'premium' THEN 0 ELSE 1 END, m.approved_at DESC"),
    run("AND m.approved_at > now() - interval '60 days'", "m.approved_at DESC"),
  ]);
  return { nearby, popular, online, hybrid, fast, featured, recent };
}

export async function trendingSearches(country: Country): Promise<string[]> {
  const rows = await q<{ query: string }>(
    `SELECT lower(query) AS query FROM search_events WHERE country=$1 AND result_merchants > 0 AND created_at > now() - interval '14 days' AND length(query) BETWEEN 3 AND 40
      GROUP BY 1 HAVING count(*) >= 2 ORDER BY count(*) DESC LIMIT 8`, [country]);
  return rows.map((r) => r.query);
}

export async function categoryList() {
  return q<{ slug: string; name: string }>("SELECT slug, name FROM categories WHERE enabled ORDER BY sort_order");
}
