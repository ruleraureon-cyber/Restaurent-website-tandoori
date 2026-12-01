import { one, q } from "./db";
import type { DeliverySummary, ProductPreview } from "./search/types";

export async function shopProfile(slug: string) {
  const m = await one<any>(
    `SELECT m.id, m.slug, m.business_name, m.description, m.logo_url, m.cover_image_url, m.merchant_type, m.price_tier, m.country, m.is_demo, m.category_slugs, m.style_tags, m.approved_at,
            w.url AS website, w.domain
       FROM merchants m LEFT JOIN LATERAL (SELECT url, domain FROM merchant_websites WHERE merchant_id=m.id AND verified_at IS NOT NULL ORDER BY is_primary DESC LIMIT 1) w ON true
      WHERE m.slug=$1 AND m.status='approved'`, [slug]);
  if (!m) return null;
  const [stores, delivery, rating, products, counts] = await Promise.all([
    q<any>("SELECT id, name, address_line1, address_line2, city, region, postal_code, country, lat, lng, phone, opening_hours, offers_collection, image_url FROM store_locations WHERE merchant_id=$1 ORDER BY created_at", [m.id]),
    q<DeliverySummary & { notes: string | null }>(`SELECT kind, min_days AS "minDays", max_days AS "maxDays", price_minor AS "priceMinor", free_over_minor AS "freeOverMinor", currency, verified, notes, country
                       FROM delivery_options WHERE merchant_id=$1 ORDER BY country, max_days NULLS LAST`, [m.id]),
    one<any>("SELECT rating, review_count, source_name, source_url, captured_at FROM merchant_ratings WHERE merchant_id=$1 AND verified_by IS NOT NULL ORDER BY captured_at DESC LIMIT 1", [m.id]),
    q<any>(`SELECT id, title, image_url, price_minor, compare_at_minor, currency, sizes, colours, brand_name, in_stock, availability_confidence, last_synced_at, is_demo
              FROM products WHERE merchant_id=$1 AND visibility='visible' ORDER BY (in_stock IS TRUE) DESC, updated_at DESC LIMIT 24`, [m.id]),
    one<{ n: number; last: Date | null }>("SELECT count(*)::int AS n, max(last_synced_at) AS last FROM products WHERE merchant_id=$1 AND visibility='visible'", [m.id]),
  ]);
  const toPreview = (r: any): ProductPreview => ({ id: r.id, title: r.title, imageUrl: r.image_url, priceMinor: r.price_minor, compareAtMinor: r.compare_at_minor, currency: r.currency, sizes: r.sizes, colours: r.colours, brand: r.brand_name, inStock: r.in_stock, availabilityConfidence: r.availability_confidence, lastSyncedAt: new Date(r.last_synced_at).toISOString(), isDemo: r.is_demo });
  return { merchant: m, stores, delivery, rating, products: products.map(toPreview), productCount: counts?.n ?? 0, lastSynced: counts?.last ?? null };
}

export async function matchingInShop(merchantId: string, ids: string[]) {
  if (!ids.length) return [];
  return q<any>(`SELECT id FROM products WHERE merchant_id=$1 AND id = ANY($2::uuid[])`, [merchantId, ids]);
}
