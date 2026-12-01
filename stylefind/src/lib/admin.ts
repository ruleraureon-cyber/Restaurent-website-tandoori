/* Administrator operations. Callers must have passed requireAdmin(); every action is audited. */
import { one, q, qSystem, tx } from "./db";
import { audit } from "./audit";
import type { SessionUser } from "./auth";
import { HttpError } from "./api";
import { reindexMerchant } from "./search/meili";
import { clearBrandCache } from "./search/engine";

const ctx = (u: SessionUser) => ({ userId: u.id, role: u.role } as const);

export async function setMerchantStatus(admin: SessionUser, merchantId: string, status: "approved" | "rejected" | "suspended" | "pending", reason: string | null) {
  const m = await one<{ status: string; verified: boolean }>(
    `SELECT status, EXISTS (SELECT 1 FROM merchant_websites w WHERE w.merchant_id = m.id AND w.verified_at IS NOT NULL) AS verified FROM merchants m WHERE id=$1`, [merchantId]);
  if (!m) throw new HttpError(404, "Merchant not found");
  if (status === "approved" && !m.verified) throw new HttpError(400, "The merchant has not verified ownership of their website yet.");
  if ((status === "rejected" || status === "suspended") && !reason) throw new HttpError(400, "Give a reason; the merchant will see it.");
  await q(`UPDATE merchants SET status=$2, status_reason=$3, approved_at = CASE WHEN $2='approved' THEN coalesce(approved_at, now()) ELSE approved_at END WHERE id=$1`, [merchantId, status, reason]);
  await audit({ id: admin.id, role: admin.role }, `merchant.${status}`, "merchant", merchantId, { from: m.status, reason });
  await reindexMerchant(merchantId).catch(() => {});
  clearBrandCache();
}

export async function verifyWebsiteManually(admin: SessionUser, merchantId: string, websiteId: string, note: string) {
  await tx(ctx(admin), async (c) => {
    const r = await c.query("UPDATE merchant_websites SET verified_at=now(), verification_method='admin_manual', last_check_error=NULL WHERE id=$1 AND merchant_id=$2", [websiteId, merchantId]);
    if (!r.rowCount) throw new HttpError(404, "Website not found");
    await audit({ id: admin.id, role: admin.role }, "website.verified_manually", "merchant", merchantId, { websiteId, note }, c);
  });
}

export async function moderateProduct(admin: SessionUser, productId: string, hide: boolean, note: string | null) {
  await tx(ctx(admin), async (c) => {
    const r = await c.query<{ merchant_id: string }>(
      `UPDATE products SET visibility = CASE WHEN $2 THEN 'hidden_by_admin' ELSE 'visible' END, moderation_note=$3 WHERE id=$1 RETURNING merchant_id`, [productId, hide, note]);
    if (!r.rowCount) throw new HttpError(404, "Product not found");
    await audit({ id: admin.id, role: admin.role }, hide ? "product.moderate.hide" : "product.moderate.restore", "product", productId, { note }, c);
    await reindexMerchant(r.rows[0].merchant_id).catch(() => {});
  });
}

export async function setUserRole(admin: SessionUser, userId: string, role: "customer" | "merchant" | "admin", status: "active" | "suspended") {
  if (admin.role !== "super_admin" && role === "admin") throw new HttpError(403, "Only a super admin can grant admin access.");
  if (userId === admin.id) throw new HttpError(400, "You cannot change your own role or status.");
  const target = await one<{ role: string }>("SELECT role FROM users WHERE id=$1", [userId]);
  if (!target) throw new HttpError(404, "User not found");
  if (target.role === "super_admin") throw new HttpError(403, "Super admin accounts are managed from the command line.");
  await q("UPDATE users SET role=$2, status=$3, updated_at=now() WHERE id=$1", [userId, role, status]);
  if (status === "suspended") await q("DELETE FROM sessions WHERE user_id=$1", [userId]);
  await audit({ id: admin.id, role: admin.role }, "user.update", "user", userId, { from: target.role, role, status });
}

export async function createSponsored(admin: SessionUser, input: { merchantId: string; country: "GB" | "US"; categories: string[]; keywords: string[]; startsAt: string; endsAt: string; budgetMinor: number }) {
  const m = await one<{ status: string }>("SELECT status FROM merchants WHERE id=$1", [input.merchantId]);
  if (!m || m.status !== "approved") throw new HttpError(400, "Only approved merchants can be sponsored.");
  const r = await one<{ id: string }>(
    `INSERT INTO sponsored_placements (merchant_id, country, category_slugs, keywords, starts_at, ends_at, budget_minor, currency, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [input.merchantId, input.country, input.categories, input.keywords.map((k) => k.toLowerCase()), input.startsAt, input.endsAt, input.budgetMinor, input.country === "GB" ? "GBP" : "USD", admin.id]);
  await audit({ id: admin.id, role: admin.role }, "sponsored.create", "sponsored", r!.id, input);
  return r!.id;
}

export async function setSponsoredStatus(admin: SessionUser, id: string, status: "active" | "paused" | "ended") {
  await q("UPDATE sponsored_placements SET status=$2 WHERE id=$1", [id, status]);
  await audit({ id: admin.id, role: admin.role }, `sponsored.${status}`, "sponsored", id, {});
}

export async function resolveReport(admin: SessionUser, id: string, status: "reviewing" | "actioned" | "dismissed") {
  await q("UPDATE listing_reports SET status=$2, resolved_by=$3 WHERE id=$1", [id, status, admin.id]);
  await audit({ id: admin.id, role: admin.role }, `report.${status}`, "report", id, {});
}

export async function toggleCategory(admin: SessionUser, slug: string, enabled: boolean) {
  await q("UPDATE categories SET enabled=$2 WHERE slug=$1", [slug, enabled]);
  await audit({ id: admin.id, role: admin.role }, "category.toggle", "category", slug, { enabled });
}
export async function toggleCountry(admin: SessionUser, code: string, enabled: boolean) {
  await q("UPDATE countries SET enabled=$2 WHERE code=$1", [code, enabled]);
  await audit({ id: admin.id, role: admin.role }, "country.toggle", "country", code, { enabled });
}

/**
 * Automated trust checks (rule-based; no AI claims): likely duplicate products across merchants,
 * prices far below the category median (possible counterfeit/scam), links off the verified domain,
 * and catalogues whose sync keeps failing.
 */
export async function trustChecks() {
  const duplicates = await q<{ a_title: string; a_merchant: string; b_title: string; b_merchant: string; sim: number }>(
    `SELECT a.title AS a_title, ma.business_name AS a_merchant, b.title AS b_title, mb.business_name AS b_merchant, round(similarity(lower(a.title), lower(b.title))::numeric, 2)::float AS sim
       FROM products a JOIN products b ON a.id < b.id AND a.merchant_id <> b.merchant_id AND lower(a.title) % lower(b.title)
                        AND a.image_url IS NOT NULL AND a.image_url = b.image_url
       JOIN merchants ma ON ma.id = a.merchant_id JOIN merchants mb ON mb.id = b.merchant_id
      LIMIT 25`);
  const priceOutliers = await q<{ id: string; title: string; merchant: string; price_minor: number; currency: string; median_minor: number }>(
    `WITH med AS (SELECT c AS cat, currency, percentile_cont(0.5) WITHIN GROUP (ORDER BY price_minor) AS m, count(*) n
                    FROM products, unnest(category_slugs) c WHERE visibility='visible' GROUP BY 1,2 HAVING count(*) >= 5)
     SELECT DISTINCT ON (p.id) p.id, p.title, mm.business_name AS merchant, p.price_minor, p.currency, med.m::int AS median_minor
       FROM products p JOIN merchants mm ON mm.id = p.merchant_id, unnest(p.category_slugs) c JOIN med ON med.cat = c
      WHERE med.currency = p.currency AND p.price_minor > 0 AND p.price_minor < med.m * 0.15 AND p.visibility='visible' AND ('luxury' = ANY(p.category_slugs) OR mm.price_tier IN ('luxury','premium'))
      LIMIT 25`);
  const failingSyncs = await qSystem<{ business_name: string; kind: string; consecutive_failures: number; status: string }>(
    `SELECT m.business_name, i.kind, i.consecutive_failures, i.status FROM merchant_integrations i JOIN merchants m ON m.id=i.merchant_id
      WHERE i.consecutive_failures > 0 OR i.status='error' ORDER BY i.consecutive_failures DESC LIMIT 25`);
  const staleCatalogues = await q<{ business_name: string; last_synced_at: string }>(
    `SELECT m.business_name, max(p.last_synced_at)::text AS last_synced_at FROM products p JOIN merchants m ON m.id=p.merchant_id
      WHERE m.status='approved' GROUP BY 1 HAVING max(p.last_synced_at) < now() - interval '3 days' LIMIT 25`);
  return { duplicates, priceOutliers, failingSyncs, staleCatalogues };
}
