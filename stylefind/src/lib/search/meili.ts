/*
 * Meilisearch adapter (optional; enabled by MEILI_HOST).
 * Evaluation: Meilisearch was chosen over Typesense for typo tolerance out of the box, simple
 * synonym configuration, a single-binary self-host option and a managed cloud; both would work.
 * PostgreSQL stays the source of truth: Meilisearch only returns ranked product ids, and every
 * retailer-level fact (approval, distance, delivery, ratings) is re-checked in PostgreSQL.
 */
import { env } from "../env";
import { q } from "../db";
import type { ParsedQuery } from "./parser";
import type { CandidateProduct, ProductEngine, SearchRequest } from "./types";
import { COLOURS, PRODUCT_TYPES, STYLES } from "./vocabulary";

const INDEX = "products";

async function meili(path: string, init: RequestInit = {}) {
  const res = await fetch(`${env.meiliHost!.replace(/\/$/, "")}${path}`, {
    ...init,
    signal: AbortSignal.timeout(8000),
    headers: { "content-type": "application/json", ...(env.meiliKey ? { authorization: `Bearer ${env.meiliKey}` } : {}), ...(init.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`Meilisearch ${init.method ?? "GET"} ${path} -> ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function waitTask(taskUid: number) {
  for (let i = 0; i < 100; i++) {
    const t = await meili(`/tasks/${taskUid}`);
    if (t.status === "succeeded") return;
    if (t.status === "failed" || t.status === "canceled") throw new Error(`Meilisearch task ${taskUid} ${t.status}: ${t.error?.message}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

export function meiliSynonyms(): Record<string, string[]> {
  const syn: Record<string, string[]> = {};
  const add = (group: string[]) => { for (const t of group) syn[t] = group.filter((x) => x !== t); };
  PRODUCT_TYPES.forEach((g) => add(g.terms));
  Object.values(COLOURS).forEach(add);
  Object.values(STYLES).forEach(add);
  return syn;
}

export async function configureMeili() {
  await meili(`/indexes`, { method: "POST", body: JSON.stringify({ uid: INDEX, primaryKey: "id" }) }).catch(() => {});
  const t = await meili(`/indexes/${INDEX}/settings`, {
    method: "PATCH",
    body: JSON.stringify({
      searchableAttributes: ["title", "brand_name", "colours", "style_tags", "materials", "category_slugs", "description"],
      filterableAttributes: ["country", "currency", "gender", "category_slugs", "colours", "sizes", "price_minor", "in_stock", "brand_lower", "merchant_id", "merchant_category_slugs", "merchant_price_tier"],
      sortableAttributes: ["price_minor", "updated_at"],
      synonyms: meiliSynonyms(),
      typoTolerance: { minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 } },
    }),
  });
  await waitTask(t.taskUid);
}

type Doc = Record<string, unknown>;
async function docsFor(where: string, params: unknown[]): Promise<Doc[]> {
  return q<Doc>(
    `SELECT p.id, p.merchant_id, p.title, left(p.description, 1000) AS description, p.brand_name, lower(p.brand_name) AS brand_lower,
            p.category_slugs, p.gender, p.colours, p.sizes, p.materials, p.style_tags, p.price_minor, p.currency, m.country,
            p.in_stock, m.category_slugs AS merchant_category_slugs, m.price_tier AS merchant_price_tier,
            extract(epoch FROM p.updated_at)::bigint AS updated_at
       FROM products p JOIN merchants m ON m.id = p.merchant_id
      WHERE p.visibility = 'visible' AND m.status = 'approved' AND ${where}`, params);
}

/** Re-index one merchant's catalogue (called after each sync and after status changes). */
export async function reindexMerchant(merchantId: string) {
  if (!env.meiliHost) return;
  const del = await meili(`/indexes/${INDEX}/documents/delete`, { method: "POST", body: JSON.stringify({ filter: `merchant_id = '${merchantId.replace(/[^a-f0-9-]/g, "")}'` }) });
  await waitTask(del.taskUid);
  const docs = await docsFor("p.merchant_id = $1", [merchantId]);
  if (docs.length) await waitTask((await meili(`/indexes/${INDEX}/documents`, { method: "POST", body: JSON.stringify(docs) })).taskUid);
}

export async function reindexAll(): Promise<number> {
  if (!env.meiliHost) return 0;
  await configureMeili();
  await waitTask((await meili(`/indexes/${INDEX}/documents`, { method: "DELETE" })).taskUid);
  const docs = await docsFor("true", []);
  for (let i = 0; i < docs.length; i += 1000) {
    await waitTask((await meili(`/indexes/${INDEX}/documents`, { method: "POST", body: JSON.stringify(docs.slice(i, i + 1000)) })).taskUid);
  }
  return docs.length;
}

const fq = (v: string) => `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;

export function buildMeiliRequest(parsed: ParsedQuery, req: SearchRequest, limit: number) {
  const f = req.filters ?? {};
  const filter: string[] = [];
  const currency = req.country === "GB" ? "GBP" : "USD";
  // Country eligibility (including cross-border shipping) is re-checked in PostgreSQL.
  const gender = f.gender ?? parsed.gender;
  if (gender === "kids") filter.push(`(gender = 'kids' OR category_slugs = 'kids')`);
  else if (gender) filter.push(`(gender = ${fq(gender)} OR gender = 'unisex' OR category_slugs = ${fq(gender === "men" ? "mens" : "womens")})`);
  const cats = [...new Set([...parsed.categories, ...(f.categories ?? [])])].filter((c) => c !== "luxury");
  if (cats.length) filter.push(`(category_slugs IN [${cats.map(fq).join(",")}] OR merchant_category_slugs IN [${cats.map(fq).join(",")}])`);
  if (parsed.tier === "luxury" || parsed.categories.includes("luxury")) filter.push(`(merchant_price_tier IN ['luxury','premium'] OR category_slugs = 'luxury')`);
  const sizes = [...parsed.sizes, ...(f.size ? [f.size.toUpperCase()] : [])];
  if (sizes.length) filter.push(`sizes IN [${sizes.map(fq).join(",")}]`);
  const brands = [...parsed.brands, ...(f.brand ? [f.brand] : [])].map((b) => b.toLowerCase());
  if (brands.length) filter.push(`brand_lower IN [${brands.map(fq).join(",")}]`);
  const max = f.priceMaxMinor ?? parsed.priceMaxMinor, min = f.priceMinMinor ?? parsed.priceMinMinor;
  if (max != null || min != null) {
    filter.push(`currency = ${fq(parsed.currencyHint ?? currency)}`);
    if (max != null) filter.push(`price_minor <= ${Math.floor(max)}`);
    if (min != null) filter.push(`price_minor >= ${Math.floor(min)}`);
  }
  if (parsed.inStockOnly || f.inStock || f.readyToday || parsed.delivery?.maxDays === 0) filter.push("in_stock = true");
  const words = [
    ...parsed.termGroups.map((g) => g[0]),
    ...parsed.colours, ...parsed.materials, ...parsed.styles, ...(f.colour ? [f.colour] : []),
  ];
  return { q: words.join(" "), filter: filter.join(" AND ") || undefined, limit, matchingStrategy: "all", showRankingScore: true, attributesToRetrieve: ["id", "merchant_id"] };
}

export const meiliEngine: ProductEngine = {
  name: "meilisearch",
  async findProducts(parsed, req, limit): Promise<CandidateProduct[]> {
    const body = buildMeiliRequest(parsed, req, limit);
    const r = await meili(`/indexes/${INDEX}/search`, { method: "POST", body: JSON.stringify(body) });
    return (r.hits as { id: string; merchant_id: string; _rankingScore: number }[]).map((h) => ({ id: h.id, merchantId: h.merchant_id, score: h._rankingScore * 2 }));
  },
};
