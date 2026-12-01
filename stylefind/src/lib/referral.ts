/*
 * Outbound referral links. Clicking "Visit official website" goes through /go/<merchant> so the
 * click is counted (no personal data) and the merchant's agreed referral parameters are attached.
 * Destination must be on the merchant's verified domain; anything else falls back to the homepage.
 */
import { one, q } from "./db";

export type ReferralSource = "search_result" | "profile" | "product_preview" | "sponsored";

export async function resolveReferral(merchantSlugOrId: string, productId: string | null, searchEventId: string | null, source: ReferralSource) {
  const m = await one<{ id: string; status: string; url: string | null; domain: string | null; referral_params: string | null }>(
    `SELECT m.id, m.status, w.url, w.domain, w.referral_params FROM merchants m
       LEFT JOIN LATERAL (SELECT url, domain, referral_params FROM merchant_websites WHERE merchant_id = m.id AND verified_at IS NOT NULL ORDER BY is_primary DESC LIMIT 1) w ON true
      WHERE (m.slug = $1 OR m.id::text = $1)`, [merchantSlugOrId]);
  if (!m || m.status !== "approved" || !m.url || !m.domain) return null;
  let dest = m.url + "/";
  if (productId && /^[0-9a-f-]{36}$/.test(productId)) {
    const p = await one<{ product_url: string }>("SELECT product_url FROM products WHERE id=$1 AND merchant_id=$2 AND visibility='visible'", [productId, m.id]);
    if (p) {
      try {
        const host = new URL(p.product_url).hostname.toLowerCase().replace(/^www\./, "");
        if (host === m.domain || host.endsWith(`.${m.domain}`)) dest = p.product_url;
      } catch { /* keep homepage */ }
    } else productId = null;
  } else productId = null;
  const url = new URL(dest);
  url.searchParams.set("utm_source", "stylefind");
  url.searchParams.set("utm_medium", "referral");
  url.searchParams.set("utm_campaign", source);
  if (m.referral_params) for (const [k, v] of new URLSearchParams(m.referral_params)) url.searchParams.set(k, v);
  const ev = searchEventId && /^[0-9a-f-]{36}$/.test(searchEventId) ? searchEventId : null;
  await q(`INSERT INTO referral_clicks (merchant_id, product_id, search_event_id, source, destination_url)
           VALUES ($1,$2,(SELECT id FROM search_events WHERE id = $3::uuid),$4,$5)`, [m.id, productId, ev, source, url.toString()]);
  return url.toString();
}
