/*
 * Loads the clearly-labelled DEMO retailers (fixtures/demo-data.ts) through the real catalogue
 * pipeline (Shopify normaliser -> applyCatalogue). Refused in production.
 *   npm run db:seed-demo            # add / refresh demo data
 *   npm run db:seed-demo -- --remove   # delete all demo merchants
 */
import { env } from "../src/lib/env";
import { pool, tx } from "../src/lib/db";
import { normaliseShopify } from "../src/lib/integrations/platforms";
import { runSync } from "../src/lib/integrations/sync";
import { reindexAll } from "../src/lib/search/meili";
import { timezoneFor } from "../src/lib/hours";
import { DEMO_MERCHANTS, demoShopifyProducts } from "../fixtures/demo-data";

export function demoOrigin(slug: string) {
  const app = new URL(env.appUrl);
  return `${app.protocol}//${slug}.localhost${app.port ? `:${app.port}` : ""}`;
}

export async function seedDemo(log = console.log) {
  if (!env.allowDemoData) throw new Error("Demo data is disabled (set ALLOW_DEMO_DATA=true; never allowed when APP_ENV=production).");
  for (const d of DEMO_MERCHANTS) {
    const origin = demoOrigin(d.slug);
    const domain = new URL(origin).hostname;
    const pending = d.slug.startsWith("pending");
    const { merchantId, integrationId } = await tx({ role: "system" }, async (c) => {
      const m = (await c.query<{ id: string }>(
        `INSERT INTO merchants (slug, business_name, business_email, business_type, merchant_type, country, description, price_tier, style_tags, category_slugs, status, plan, is_demo, approved_at)
         VALUES ($1,$2,$3,'limited_company',$4,$5,$6,$7,$8,$9,$10,$11,true, CASE WHEN $10='approved' THEN now() END)
         ON CONFLICT (slug) DO UPDATE SET business_name=EXCLUDED.business_name, description=EXCLUDED.description, merchant_type=EXCLUDED.merchant_type,
           price_tier=EXCLUDED.price_tier, style_tags=EXCLUDED.style_tags, category_slugs=EXCLUDED.category_slugs, plan=EXCLUDED.plan
         RETURNING id`,
        [d.slug, d.name, `demo+${d.slug}@example.com`, d.type, d.country, d.description, d.tier, d.styleTags, d.categories, pending ? "pending" : "approved", d.plan ?? "free"])).rows[0];
      await c.query("DELETE FROM merchant_websites WHERE merchant_id=$1", [m.id]);
      await c.query(`INSERT INTO merchant_websites (merchant_id, url, domain, verification_token, verification_method, verified_at) VALUES ($1,$2,$3,'demo','admin_manual', now())`, [m.id, origin, domain]);
      await c.query("DELETE FROM store_locations WHERE merchant_id=$1", [m.id]);
      for (const s of d.stores) {
        await c.query(`INSERT INTO store_locations (merchant_id, name, address_line1, city, region, postal_code, country, lat, lng, geocode_source, offers_collection, timezone, opening_hours)
                       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'demo',$10,$11,$12)`,
          [m.id, s.name, s.address, s.city, s.region ?? null, s.postcode, d.country, s.lat, s.lng, s.collection, timezoneFor(d.country, s.lng),
            JSON.stringify({ mon: [["09:30", "18:00"]], tue: [["09:30", "18:00"]], wed: [["09:30", "18:00"]], thu: [["09:30", "20:00"]], fri: [["09:30", "18:00"]], sat: [["10:00", "18:00"]], sun: [["11:00", "17:00"]] })]);
      }
      await c.query("DELETE FROM delivery_options WHERE merchant_id=$1", [m.id]);
      for (const o of d.delivery) {
        await c.query(`INSERT INTO delivery_options (merchant_id, kind, country, radius_km, min_days, max_days, price_minor, free_over_minor, currency, verified, verified_at, source, notes)
                       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, CASE WHEN $10 THEN now() END, 'merchant_declared', 'Demo data')`,
          [m.id, o.kind, o.country, o.radiusKm ?? null, o.min ?? null, o.max ?? null, o.price ?? null, o.freeOver ?? null, o.country === "GB" ? "GBP" : "USD", o.verified]);
      }
      await c.query("DELETE FROM merchant_ratings WHERE merchant_id=$1", [m.id]);
      if (d.rating) await c.query(`INSERT INTO merchant_ratings (merchant_id, source_name, source_url, rating, review_count, verified_by)
                                   VALUES ($1,$2,$3,$4,$5,(SELECT id FROM users WHERE role IN ('admin','super_admin') ORDER BY created_at LIMIT 1))`,
        [m.id, d.rating.source, d.rating.url, d.rating.value, d.rating.count]);
      let i = (await c.query<{ id: string }>("SELECT id FROM merchant_integrations WHERE merchant_id=$1 AND kind='shopify'", [m.id])).rows[0];
      if (!i) i = (await c.query<{ id: string }>(`INSERT INTO merchant_integrations (merchant_id, kind, feed_url, sync_interval_minutes) VALUES ($1,'shopify',$2,1440) RETURNING id`, [m.id, origin])).rows[0];
      return { merchantId: m.id, integrationId: i.id };
    });
    const products = normaliseShopify(demoShopifyProducts(d) as never, origin, d.country === "GB" ? "GBP" : "USD");
    const r = await runSync(integrationId, "seed", { products, warnings: [], source: "shopify" });
    log(`${d.name.padEnd(34)} ${d.country} ${pending ? "pending " : "approved"} products: +${r.created} ~${r.updated} -${r.deleted} (${r.status}) ${merchantId}`);
  }
  const n = await reindexAll().catch((e) => { log(`Meilisearch reindex skipped: ${(e as Error).message}`); return 0; });
  if (n) log(`Meilisearch: indexed ${n} products`);
}

export async function removeDemo() {
  const r = await pool().query("DELETE FROM merchants WHERE is_demo");
  return r.rowCount;
}

if (require.main === module) {
  (process.argv.includes("--remove") ? removeDemo().then((n) => console.log(`removed ${n} demo merchants`)) : seedDemo())
    .then(() => pool().end()).catch((e) => { console.error(e.message); process.exit(1); });
}
