/* Merchant onboarding and self-service operations. Every write is audited. */
import type { PoolClient } from "pg";
import { z } from "zod";
import { one, q, tx } from "./db";
import { audit } from "./audit";
import { encryptSecret, randomToken } from "./crypto";
import { createUser, type SessionUser } from "./auth";
import { canonicalSite, assertPublicUrl } from "./net";
import { geocode } from "./geo";
import { timezoneFor } from "./hours";
import { checkOwnership, type VerifyMethod } from "./verification";
import { HttpError } from "./api";
import type { Country } from "./money";
import { deliverySchema, integrationSchema, profileSchema, registerMerchantSchema, storeSchema } from "./validation";
import { reindexMerchant } from "./search/meili";

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "shop";
}

async function uniqueSlug(c: PoolClient, base: string) {
  let slug = slugify(base);
  for (let i = 2; (await c.query("SELECT 1 FROM merchants WHERE slug=$1", [slug])).rowCount; i++) slug = `${slugify(base)}-${i}`;
  return slug;
}

const ctxFor = (u: SessionUser) => ({ userId: u.id, role: u.role } as const);

export async function registerMerchant(input: z.infer<typeof registerMerchantSchema>) {
  const site = canonicalSite(input.websiteUrl);
  await assertPublicUrl(site.url).catch((e) => { throw new HttpError(400, `Website: ${(e as Error).message}`); });
  const taken = await one("SELECT 1 FROM merchant_websites WHERE domain=$1 AND verified_at IS NOT NULL", [site.domain]);
  if (taken) throw new HttpError(409, "That website is already verified by another merchant account. Contact support if this is your business.");
  if (await one("SELECT 1 FROM users WHERE email=$1", [input.email])) throw new HttpError(409, "An account with that email already exists. Sign in instead.");

  let geo = null;
  if (input.address && input.merchantType !== "online") {
    geo = await geocode(input.address.postalCode, input.country as Country);
    if (!geo) throw new HttpError(400, "We could not locate that postcode / ZIP code. Please check it.");
  }
  const userId = await createUser(input.email, input.password, "merchant", input.displayName);
  return tx({ userId, role: "merchant" }, async (c) => {
    const slug = await uniqueSlug(c, input.businessName);
    const m = (await c.query<{ id: string }>(
      `INSERT INTO merchants (slug, business_name, business_email, business_type, merchant_type, country, description, price_tier, category_slugs)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [slug, input.businessName, input.businessEmail, input.businessType, input.merchantType, input.country, input.description, input.priceTier ?? null, input.categories])).rows[0];
    await c.query("INSERT INTO merchant_members (merchant_id, user_id, role) VALUES ($1,$2,'owner')", [m.id, userId]);
    await c.query("INSERT INTO merchant_websites (merchant_id, url, domain, verification_token) VALUES ($1,$2,$3,$4)", [m.id, site.url, site.domain, `sf-${randomToken(18)}`]);
    if (input.address && geo) {
      await c.query(
        `INSERT INTO store_locations (merchant_id, name, address_line1, address_line2, city, region, postal_code, country, lat, lng, geocode_source, offers_collection, timezone)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [m.id, `${input.businessName} – ${input.address.city}`, input.address.line1, input.address.line2 ?? null, input.address.city, input.address.region ?? null,
          input.address.postalCode.toUpperCase(), input.country, geo.lat, geo.lng, geo.source, input.offersCollection, timezoneFor(input.country, geo.lng)]);
    }
    // Declared delivery regions are recorded unverified with no timescales until the merchant confirms details.
    for (const kind of input.deliveryRegions) {
      await c.query("INSERT INTO delivery_options (merchant_id, kind, country, verified) VALUES ($1,$2,$3,false)", [m.id, kind, input.country]);
    }
    if (input.offersCollection) await c.query("INSERT INTO delivery_options (merchant_id, kind, country, verified) VALUES ($1,'store_collection',$2,false)", [m.id, input.country]);
    await audit({ id: userId, role: "merchant" }, "merchant.register", "merchant", m.id, { slug, domain: site.domain }, c);
    return { merchantId: m.id, userId, slug };
  });
}

export async function merchantForUser(userId: string) {
  return one<{ id: string; slug: string; business_name: string; status: string; plan: string; country: Country }>(
    `SELECT m.id, m.slug, m.business_name, m.status, m.plan, m.country FROM merchant_members mm JOIN merchants m ON m.id = mm.merchant_id
      WHERE mm.user_id = $1 ORDER BY mm.created_at LIMIT 1`, [userId]);
}

export async function merchantDashboard(merchantId: string, user: SessionUser) {
  return tx(ctxFor(user), async (c) => {
    const merchant = (await c.query("SELECT * FROM merchants WHERE id=$1", [merchantId])).rows[0];
    const websites = (await c.query("SELECT id, url, domain, verification_token, verification_method, verified_at, last_check_at, last_check_error, referral_params FROM merchant_websites WHERE merchant_id=$1 ORDER BY is_primary DESC", [merchantId])).rows;
    const stores = (await c.query("SELECT * FROM store_locations WHERE merchant_id=$1 ORDER BY created_at", [merchantId])).rows;
    const delivery = (await c.query("SELECT * FROM delivery_options WHERE merchant_id=$1 ORDER BY kind, country", [merchantId])).rows;
    const integrations = (await c.query(
      `SELECT i.id, i.kind, i.feed_url, i.status, i.sync_interval_minutes, i.next_sync_at, i.last_synced_at, i.consecutive_failures,
              (i.credentials_encrypted IS NOT NULL) AS has_credentials,
              (SELECT row_to_json(r) FROM (SELECT id, status, started_at, finished_at, fetched, created, updated, deleted, skipped, error, log FROM sync_runs WHERE integration_id=i.id ORDER BY started_at DESC LIMIT 1) r) AS last_run
         FROM merchant_integrations i WHERE i.merchant_id=$1 ORDER BY i.created_at`, [merchantId])).rows;
    const productStats = (await c.query(
      `SELECT count(*)::int AS total, count(*) FILTER (WHERE visibility='visible')::int AS visible, count(*) FILTER (WHERE in_stock IS TRUE)::int AS in_stock,
              count(*) FILTER (WHERE image_url IS NULL)::int AS no_image, count(*) FILTER (WHERE cardinality(colours)=0)::int AS no_colour,
              count(*) FILTER (WHERE cardinality(sizes)=0)::int AS no_size, count(*) FILTER (WHERE length(description) < 20)::int AS thin_description,
              count(*) FILTER (WHERE gender IS NULL)::int AS no_gender, count(*) FILTER (WHERE in_stock IS NULL)::int AS unknown_stock
         FROM products WHERE merchant_id=$1`, [merchantId])).rows[0];
    const subscription = (await c.query("SELECT plan, currency, status, current_period_end FROM subscriptions WHERE merchant_id=$1 ORDER BY created_at DESC LIMIT 1", [merchantId])).rows[0] ?? null;
    return { merchant, websites, stores, delivery, integrations, productStats, subscription };
  });
}

export async function updateProfile(merchantId: string, user: SessionUser, input: z.infer<typeof profileSchema>) {
  await q(`UPDATE merchants SET business_name=$2, description=$3, logo_url=nullif($4,''), cover_image_url=nullif($5,''), price_tier=$6, category_slugs=$7, style_tags=$8, merchant_type=$9 WHERE id=$1`,
    [merchantId, input.businessName, input.description, input.logoUrl ?? "", input.coverImageUrl ?? "", input.priceTier ?? null, input.categories, input.styleTags, input.merchantType]);
  await audit({ id: user.id, role: user.role }, "merchant.profile.update", "merchant", merchantId, { fields: Object.keys(input) });
  await reindexMerchant(merchantId).catch(() => {});
}

export async function verifyWebsite(merchantId: string, websiteId: string, method: VerifyMethod, user: SessionUser) {
  const w = await one<{ id: string; url: string; domain: string; verification_token: string }>(
    "SELECT id, url, domain, verification_token FROM merchant_websites WHERE id=$1 AND merchant_id=$2", [websiteId, merchantId]);
  if (!w) throw new HttpError(404, "Website not found");
  const result = await checkOwnership(w.url, w.domain, w.verification_token, method);
  await tx(ctxFor(user), async (c) => {
    if (result.ok) {
      const clash = (await c.query("SELECT 1 FROM merchant_websites WHERE domain=$1 AND verified_at IS NOT NULL AND id<>$2", [w.domain, w.id])).rowCount;
      if (clash) throw new HttpError(409, "This domain is already verified by another merchant. Contact support.");
      await c.query("UPDATE merchant_websites SET verified_at=now(), verification_method=$2, last_check_at=now(), last_check_error=NULL WHERE id=$1", [w.id, method]);
    } else {
      await c.query("UPDATE merchant_websites SET last_check_at=now(), last_check_error=$2 WHERE id=$1", [w.id, result.detail]);
    }
    await audit({ id: user.id, role: user.role }, result.ok ? "website.verified" : "website.verify_failed", "merchant", merchantId, { domain: w.domain, method, detail: result.detail }, c);
  });
  return result;
}

export async function addStore(merchantId: string, user: SessionUser, input: z.infer<typeof storeSchema>, country: Country) {
  let lat = input.lat, lng = input.lng, source = "manual";
  if (lat == null || lng == null) {
    const g = await geocode(`${input.postalCode}`, country);
    if (!g) throw new HttpError(400, "We could not locate that postcode / ZIP code. Enter coordinates or check the code.");
    lat = g.lat; lng = g.lng; source = g.source;
  }
  return tx(ctxFor(user), async (c) => {
    const r = (await c.query<{ id: string }>(
      `INSERT INTO store_locations (merchant_id, name, address_line1, address_line2, city, region, postal_code, country, lat, lng, geocode_source, phone, opening_hours, offers_collection, timezone)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [merchantId, input.name, input.addressLine1, input.addressLine2 ?? null, input.city, input.region ?? null, input.postalCode.toUpperCase(), country, lat, lng, source,
        input.phone ?? null, JSON.stringify(input.openingHours), input.offersCollection, timezoneFor(country, lng!)])).rows[0];
    await audit({ id: user.id, role: user.role }, "store.create", "store", r.id, { merchantId }, c);
    return r.id;
  });
}

export async function updateStore(merchantId: string, storeId: string, user: SessionUser, input: z.infer<typeof storeSchema>) {
  return tx(ctxFor(user), async (c) => {
    const r = await c.query(
      `UPDATE store_locations SET name=$3, address_line1=$4, address_line2=$5, city=$6, region=$7, postal_code=$8, phone=$9, opening_hours=$10, offers_collection=$11,
              lat=coalesce($12, lat), lng=coalesce($13, lng), updated_at=now() WHERE id=$1 AND merchant_id=$2`,
      [storeId, merchantId, input.name, input.addressLine1, input.addressLine2 ?? null, input.city, input.region ?? null, input.postalCode.toUpperCase(), input.phone ?? null,
        JSON.stringify(input.openingHours), input.offersCollection, input.lat ?? null, input.lng ?? null]);
    if (!r.rowCount) throw new HttpError(404, "Store not found");
    await audit({ id: user.id, role: user.role }, "store.update", "store", storeId, { merchantId }, c);
  });
}

export async function deleteStore(merchantId: string, storeId: string, user: SessionUser) {
  return tx(ctxFor(user), async (c) => {
    const r = await c.query("DELETE FROM store_locations WHERE id=$1 AND merchant_id=$2", [storeId, merchantId]);
    if (!r.rowCount) throw new HttpError(404, "Store not found");
    await audit({ id: user.id, role: user.role }, "store.delete", "store", storeId, { merchantId }, c);
  });
}

export async function upsertDelivery(merchantId: string, user: SessionUser, input: z.infer<typeof deliverySchema>, id?: string) {
  const currency = input.country === "GB" ? "GBP" : "USD";
  return tx(ctxFor(user), async (c) => {
    const params = [merchantId, input.kind, input.country, input.radiusKm ?? null, input.minDays ?? null, input.maxDays ?? null, input.priceMinor ?? null, input.freeOverMinor ?? null, currency, input.notes ?? null];
    let rid = id;
    if (id) {
      const r = await c.query(`UPDATE delivery_options SET kind=$2, country=$3, radius_km=$4, min_days=$5, max_days=$6, price_minor=$7, free_over_minor=$8, currency=$9, notes=$10,
                                 verified=true, verified_at=now(), source='merchant_declared', updated_at=now() WHERE id=$11 AND merchant_id=$1`, [...params, id]);
      if (!r.rowCount) throw new HttpError(404, "Delivery option not found");
    } else {
      rid = (await c.query<{ id: string }>(`INSERT INTO delivery_options (merchant_id, kind, country, radius_km, min_days, max_days, price_minor, free_over_minor, currency, notes, verified, verified_at)
                                    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true,now()) RETURNING id`, params)).rows[0].id;
    }
    await audit({ id: user.id, role: user.role }, "delivery.confirm", "delivery_option", rid!, { merchantId, kind: input.kind, maxDays: input.maxDays }, c);
    return rid!;
  });
}

export async function deleteDelivery(merchantId: string, id: string, user: SessionUser) {
  return tx(ctxFor(user), async (c) => {
    const r = await c.query("DELETE FROM delivery_options WHERE id=$1 AND merchant_id=$2", [id, merchantId]);
    if (!r.rowCount) throw new HttpError(404, "Delivery option not found");
    await audit({ id: user.id, role: user.role }, "delivery.delete", "delivery_option", id, { merchantId }, c);
  });
}

export async function addIntegration(merchantId: string, user: SessionUser, input: z.infer<typeof integrationSchema>) {
  const site = await one<{ domain: string }>("SELECT domain FROM merchant_websites WHERE merchant_id=$1 AND verified_at IS NOT NULL ORDER BY is_primary DESC LIMIT 1", [merchantId]);
  if (!site) throw new HttpError(400, "Verify your website before connecting a catalogue.");
  const feedHost = new URL(input.feedUrl).hostname.toLowerCase().replace(/^www\./, "");
  const platformHost = /(^|\.)(myshopify\.com|shopifycdn\.com|wixstatic\.com|wix\.com|googleusercontent\.com|s3\.amazonaws\.com|storage\.googleapis\.com|blob\.core\.windows\.net)$/.test(feedHost);
  if (!(feedHost === site.domain || feedHost.endsWith(`.${site.domain}`) || platformHost)) {
    throw new HttpError(400, `The catalogue URL must be on ${site.domain} (or a recognised e-commerce / file host) so we know it is yours.`);
  }
  await assertPublicUrl(input.feedUrl).catch((e) => { throw new HttpError(400, `Catalogue URL: ${(e as Error).message}`); });
  return tx(ctxFor(user), async (c) => {
    const r = (await c.query<{ id: string }>(
      `INSERT INTO merchant_integrations (merchant_id, kind, feed_url, credentials_encrypted, sync_interval_minutes, authorised_by)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [merchantId, input.kind, input.feedUrl, input.credentials ? encryptSecret(input.credentials) : null, input.syncIntervalMinutes, user.id])).rows[0];
    await audit({ id: user.id, role: user.role }, "integration.create", "integration", r.id, { merchantId, kind: input.kind, feedHost }, c);
    return r.id;
  });
}

export async function setIntegrationStatus(merchantId: string, integrationId: string, status: "active" | "paused", user: SessionUser) {
  return tx(ctxFor(user), async (c) => {
    const r = await c.query("UPDATE merchant_integrations SET status=$3, consecutive_failures = CASE WHEN $3='active' THEN 0 ELSE consecutive_failures END, next_sync_at = CASE WHEN $3='active' THEN now() ELSE next_sync_at END WHERE id=$1 AND merchant_id=$2", [integrationId, merchantId, status]);
    if (!r.rowCount) throw new HttpError(404, "Integration not found");
    await audit({ id: user.id, role: user.role }, `integration.${status}`, "integration", integrationId, { merchantId }, c);
  });
}

export async function deleteIntegration(merchantId: string, integrationId: string, user: SessionUser, removeProducts: boolean) {
  return tx(ctxFor(user), async (c) => {
    if (removeProducts) await c.query("DELETE FROM products WHERE integration_id=$1 AND merchant_id=$2", [integrationId, merchantId]);
    const r = await c.query("DELETE FROM merchant_integrations WHERE id=$1 AND merchant_id=$2", [integrationId, merchantId]);
    if (!r.rowCount) throw new HttpError(404, "Integration not found");
    await audit({ id: user.id, role: user.role }, "integration.delete", "integration", integrationId, { merchantId, removeProducts }, c);
  });
}

export async function setProductVisibility(merchantId: string, productId: string, visible: boolean, user: SessionUser) {
  return tx(ctxFor(user), async (c) => {
    const r = await c.query(`UPDATE products SET visibility = CASE WHEN $3 THEN 'visible' ELSE 'hidden_by_merchant' END
                              WHERE id=$1 AND merchant_id=$2 AND visibility <> 'hidden_by_admin'`, [productId, merchantId, visible]);
    if (!r.rowCount) throw new HttpError(404, "Product not found (or hidden by a moderator)");
    await audit({ id: user.id, role: user.role }, visible ? "product.show" : "product.hide", "product", productId, { merchantId }, c);
  });
}

export async function setReferralParams(merchantId: string, websiteId: string, params: string, user: SessionUser) {
  const clean = params.replace(/^\?/, "").trim();
  if (clean && !/^[\w.~-]+=[\w.~%-]*(&[\w.~-]+=[\w.~%-]*)*$/.test(clean)) throw new HttpError(400, "Use simple key=value pairs separated by &");
  await tx(ctxFor(user), async (c) => {
    await c.query("UPDATE merchant_websites SET referral_params=nullif($3,'') WHERE id=$1 AND merchant_id=$2", [websiteId, merchantId, clean]);
    await audit({ id: user.id, role: user.role }, "website.referral_params", "merchant", merchantId, { params: clean }, c);
  });
}
