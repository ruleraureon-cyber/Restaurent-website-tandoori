/*
 * Integration tests against a real PostgreSQL test database (TEST_DATABASE_URL, default stylefind_test).
 * Migrates from scratch, loads demo retailers through the real catalogue pipeline, then checks search,
 * isolation of unapproved merchants, delivery honesty and sync behaviour.
 */
import { beforeAll, describe, expect, it } from "vitest";

const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgres://stylefind:stylefind_dev@localhost:5432/stylefind_test";
process.env.DATABASE_URL = TEST_DB;
process.env.APP_ENV = "test";
process.env.ALLOW_DEMO_DATA = "true";
process.env.MEILI_HOST = "";
process.env.ANTHROPIC_API_KEY = "";
process.env.APP_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

let search: typeof import("@/lib/search/engine").search;
let db: typeof import("@/lib/db");

beforeAll(async () => {
  const { Client } = await import("pg");
  const c = new Client({ connectionString: TEST_DB });
  await c.connect();
  await c.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO public;");
  for (const ext of ["pg_trgm", "unaccent", "pgcrypto"]) await c.query(`CREATE EXTENSION IF NOT EXISTS ${ext}`).catch(() => {});
  await c.end();
  const { migrate } = await import("../../scripts/migrate");
  await migrate(TEST_DB, () => {});
  const { seedDemo } = await import("../../scripts/seed-demo");
  await seedDemo(() => {});
  search = (await import("@/lib/search/engine")).search;
  db = await import("@/lib/db");
}, 60_000);

const sys = async <T = any>(sql: string, params: unknown[] = []): Promise<T | null> => db.tx({ role: "system" }, async (c) => (await c.query(sql, params)).rows[0] ?? null);
const names = (r: Awaited<ReturnType<typeof search>>) => r.results.map((x) => x.name);

describe("search over indexed demo retailers", () => {
  it("finds black trousers and never shows a pending merchant", async () => {
    const r = await search({ query: "black trousers", country: "GB", log: false });
    expect(names(r)).toContain("Northlane Outfitters (Demo)");
    expect(names(r)).not.toContain("Pending Boutique (Demo)");
    for (const m of r.results) for (const p of m.products) expect(p.title.toLowerCase()).toMatch(/trouser|chino|pant/);
  });
  it("applies price ceilings in the shopper's currency", async () => {
    const r = await search({ query: "black leather jackets under £100", country: "GB", log: false });
    expect(r.results.length).toBeGreaterThan(0);
    for (const m of r.results) for (const p of m.products) { expect(p.priceMinor).toBeLessThanOrEqual(10000); expect(p.currency).toBe("GBP"); }
  });
  it("'available tomorrow' only returns retailers with confirmed next-day delivery", async () => {
    const r = await search({ query: "waterproof jackets available tomorrow", country: "GB", log: false });
    expect(r.results.length).toBeGreaterThan(0);
    for (const m of r.results) expect(m.fastestVerifiedDays).not.toBeNull();
    for (const m of r.results) expect(m.fastestVerifiedDays!).toBeLessThanOrEqual(1);
    expect(names(r)).not.toContain("Kestrel Athletic (Demo)"); // 2–3 day delivery
  });
  it("local delivery needs the shopper's location to count", async () => {
    const without = await search({ query: "kids raincoat available tomorrow", country: "GB", log: false });
    expect(names(without)).not.toContain("Little Wren Kids (Demo)");
    const near = await search({ query: "kids raincoat available tomorrow", country: "GB", location: { lat: 50.83, lng: -0.14 }, log: false });
    expect(names(near)).toContain("Little Wren Kids (Demo)");
  });
  it("shop-finding queries use location and price tier", async () => {
    const r = await search({ query: "affordable clothing stores near me", country: "GB", location: { lat: 51.52, lng: -0.08 }, log: false });
    expect(names(r)).toEqual(["Brick Lane Threads (Demo)"]);
    const lux = await search({ query: "luxury fashion brands in New York", country: "US", log: false });
    expect(names(lux)).toContain("Hudson Row (Demo)");
    expect(names(lux)).not.toContain("Bodega Basics (Demo)");
  });
  it("is honest when nothing matches (no invented brands)", async () => {
    const r = await search({ query: "Nike trainers size 9", country: "GB", log: false });
    expect(r.total).toBe(0);
    expect(r.suggestions.length).toBeGreaterThan(0);
  });
  it("tolerates typos and US/UK synonyms", async () => {
    expect(names(await search({ query: "trousres", country: "GB", log: false }))).toContain("Northlane Outfitters (Demo)");
    expect(names(await search({ query: "sneakers", country: "GB", log: false }))).toContain("Kestrel Athletic (Demo)");
  });
  it("respects country: UK retailers shipping to the US appear in US results", async () => {
    const r = await search({ query: "running trainers", country: "US", log: false });
    expect(names(r)).toContain("Kestrel Athletic (Demo)");
    const uk = await search({ query: "silk dress", country: "GB", log: false });
    expect(names(uk)).not.toContain("Hudson Row (Demo)");
  });
  it("logs searches and impressions without personal data", async () => {
    const r = await search({ query: "hoodie", country: "GB" });
    const ev = await db.one<any>("SELECT * FROM search_events WHERE id=$1", [r.searchEventId]);
    expect(ev.query).toBe("hoodie");
    expect(Object.keys(ev)).not.toContain("ip");
    const imp = await db.q("SELECT * FROM search_impressions WHERE search_event_id=$1", [r.searchEventId]);
    expect(imp.length).toBe(r.results.length);
  });
  it("sorts by fastest verified delivery and nearest shop", async () => {
    const r = await search({ query: "jacket", country: "US", location: { lat: 40.72, lng: -74.0 }, sort: "nearest", log: false });
    const d = r.results.map((x) => x.distanceKm ?? Infinity);
    expect([...d].sort((a, b) => a - b)).toEqual(d);
  });
});

describe("standout features", () => {
  const nyNoon = new Date("2026-03-04T17:00:00Z"); // Wednesday 12:00 in New York
  const nyNight = new Date("2026-03-05T02:30:00Z"); // Wednesday 21:30 in New York: shops closed until tomorrow
  it("Ready today: nearby shops open today with stock, plus confirmed same-day delivery", async () => {
    const near = { lat: 40.725, lng: -73.99 };
    const r = await search({ query: "new in", country: "US", location: near, filters: { readyToday: true }, now: nyNoon, log: false });
    expect(names(r)).toEqual(expect.arrayContaining(["Hudson Row (Demo)", "Bodega Basics (Demo)"]));
    for (const m of r.results) { expect(m.readyToday).toBe(true); for (const p of m.products) expect(p.inStock).toBe(true); }
    expect(names(r)).not.toContain("Pacific Drift (Demo)"); // online-only, 3–5 day shipping
    // After closing time the walk-in shops no longer count for "today"; Hudson Row still qualifies via its same-day courier.
    const late = await search({ query: "new in", country: "US", location: near, filters: { readyToday: true }, now: nyNight, log: false });
    expect(names(late)).not.toContain("Bodega Basics (Demo)");
    expect(names(late)).toContain("Hudson Row (Demo)");
  });
  it("'today' in the query means the same thing", async () => {
    const r = await search({ query: "dress available today", country: "US", location: { lat: 40.725, lng: -73.99 }, now: nyNoon, log: false });
    expect(names(r)).toContain("Hudson Row (Demo)");
  });
  it("shows the delivered total and sorts by it", async () => {
    const r = await search({ query: "trainers", country: "GB", sort: "lowest_delivered", log: false });
    const k = r.results.find((x) => x.name === "Kestrel Athletic (Demo)")!;
    // Kestrel: £3.99 UK delivery, free over £50; both trainers cost over £50
    for (const p of k.products) expect(p.deliveredMinor).toBe(p.priceMinor);
    expect(k.lowestDeliveredMinor).toBe(8500);
  });
  it("flags and filters by the shopper's size using variant stock", async () => {
    const fit = { shoe: "11" };
    const r = await search({ query: "chelsea boots", country: "GB", fit, log: false });
    const boots = r.results.find((x) => x.name === "Northlane Outfitters (Demo)")!.products[0];
    expect(boots.sizesInStock).not.toContain("11"); // size 11 is out of stock in the demo feed
    expect(boots.yourSize).toBeNull();
    const only = await search({ query: "chelsea boots", country: "GB", fit, filters: { mySize: true }, log: false });
    expect(only.total).toBe(0);
    const fits = await search({ query: "chelsea boots", country: "GB", fit: { shoe: "9" }, filters: { mySize: true }, log: false });
    expect(fits.results[0].products[0].yourSize).toBe("9");
  });
  it("product detail: price history, alternatives from other shops", async () => {
    const { productDetail } = await import("@/lib/products");
    const id = (await db.one<{ id: string }>("SELECT id FROM products WHERE title = 'Men''s Oversized White T-Shirt'"))!.id;
    const d = (await productDetail(id, "GB", null, { top: "M" }))!;
    expect(d.yourSize).toBe("M");
    expect(d.history.length).toBeGreaterThan(0);
    expect(d.alternatives.every((a: any) => a.business_name !== "Northlane Outfitters (Demo)")).toBe(true);
    expect(d.alternatives.length).toBeGreaterThan(0);
  });
});

describe("catalogue sync safeguards", () => {
  it("removes products the source no longer lists, and records price changes", async () => {
    const { runSync } = await import("@/lib/integrations/sync");
    const { normaliseShopify } = await import("@/lib/integrations/platforms");
    const { DEMO_MERCHANTS, demoShopifyProducts } = await import("../../fixtures/demo-data");
    const d = DEMO_MERCHANTS[0];
    const integ = await sys<{ id: string }>("SELECT i.id FROM merchant_integrations i JOIN merchants m ON m.id=i.merchant_id WHERE m.slug=$1", [d.slug]);
    const origin = (await db.one<{ url: string }>("SELECT w.url FROM merchant_websites w JOIN merchants m ON m.id=w.merchant_id WHERE m.slug=$1", [d.slug]))!.url;
    const raw = demoShopifyProducts(d) as any[];
    raw[0].variants.forEach((v: any) => (v.price = "41.00"));
    const products = normaliseShopify(raw.slice(0, -1), origin, "GBP");
    const r = await runSync(integ!.id, "manual", { products, warnings: [], source: "shopify" });
    expect(r.status).toBe("succeeded");
    expect(r.deleted).toBe(1);
    const snap = await db.one<any>("SELECT s.price_minor FROM inventory_snapshots s JOIN products p ON p.id=s.product_id WHERE p.title=$1 ORDER BY s.captured_at DESC LIMIT 1", [raw[0].title]);
    expect(snap.price_minor).toBe(4100);
  });
  it("skips products whose links leave the verified domain", async () => {
    const { runSync } = await import("@/lib/integrations/sync");
    const { normaliseShopify } = await import("@/lib/integrations/platforms");
    const { DEMO_MERCHANTS, demoShopifyProducts } = await import("../../fixtures/demo-data");
    const d = DEMO_MERCHANTS[1];
    const integ = await sys<{ id: string }>("SELECT i.id FROM merchant_integrations i JOIN merchants m ON m.id=i.merchant_id WHERE m.slug=$1", [d.slug]);
    const products = normaliseShopify(demoShopifyProducts(d) as any, "https://evil.example", "GBP");
    const r = await runSync(integ!.id, "manual", { products, warnings: [], source: "shopify" });
    expect(r.skipped).toBe(products.length);
    expect(r.status).toBe("partial");
  });
  it("refuses mass deletion and records failures", async () => {
    const { runSync } = await import("@/lib/integrations/sync");
    const integ = await sys<{ id: string }>("SELECT i.id FROM merchant_integrations i JOIN merchants m ON m.id=i.merchant_id WHERE m.slug='hudson-row-demo'");
    const r = await runSync(integ!.id, "manual", { products: [], warnings: [], source: "shopify" });
    expect(r.status).toBe("failed");
    const i = await sys<any>("SELECT consecutive_failures FROM merchant_integrations WHERE id=$1", [integ!.id]);
    expect(i.consecutive_failures).toBe(1);
    expect(Number((await db.one<any>("SELECT count(*) n FROM products p JOIN merchants m ON m.id=p.merchant_id WHERE m.slug='hudson-row-demo'"))!.n)).toBe(4);
  });
});

describe("row-level security", () => {
  it("blocks writes to another merchant's products", async () => {
    const other = await db.one<{ id: string }>("SELECT id FROM merchants WHERE slug='bodega-basics-demo'");
    const stranger = "00000000-0000-4000-8000-000000000001";
    const n = await db.tx({ userId: stranger, role: "merchant" }, async (c) => (await c.query("UPDATE products SET title='hacked' WHERE merchant_id=$1", [other!.id])).rowCount);
    expect(n).toBe(0);
    const creds = await db.tx({ userId: stranger, role: "merchant" }, async (c) => (await c.query("SELECT * FROM merchant_integrations")).rowCount);
    expect(creds).toBe(0);
  });
});

describe("Meilisearch engine (runs when MEILI_TEST_HOST is set)", () => {
  it.skipIf(!process.env.MEILI_TEST_HOST)("returns the same retailers, honours country and typo tolerance", async () => {
    process.env.MEILI_HOST = process.env.MEILI_TEST_HOST!;
    process.env.MEILI_API_KEY = process.env.MEILI_TEST_KEY ?? "";
    const { reindexAll } = await import("@/lib/search/meili");
    expect(await reindexAll()).toBeGreaterThan(0);
    try {
      const r = await search({ query: "black trousers", country: "GB", log: false });
      expect(r.engine).toBe("meilisearch");
      expect(names(r)).toContain("Northlane Outfitters (Demo)");
      expect(names(r)).not.toContain("Bodega Basics (Demo)");
      expect(names(await search({ query: "trousres", country: "GB", log: false }))).toContain("Northlane Outfitters (Demo)");
    } finally { process.env.MEILI_HOST = ""; }
  });
});
