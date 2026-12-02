/*
 * PostgreSQL product retrieval: weighted full-text search (title/brand A, colour/category/style B,
 * description D) with UK/US synonym groups, structured filters, and a trigram fallback for typos.
 */
import { q } from "../db";
import type { ParsedQuery } from "./parser";
import type { CandidateProduct, ProductEngine, SearchRequest } from "./types";
import { COLOURS, MATERIALS, STYLES } from "./vocabulary";

const tok = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);

class Sql {
  params: unknown[] = [];
  p(v: unknown) { this.params.push(v); return `$${this.params.length}`; }
}

/** tsquery for one word that matches both stemmed (english) and exact (simple) lexemes. */
function wordQuery(s: Sql, w: string, prefix: boolean) {
  const ph = s.p(prefix ? `${w}:*` : w);
  return `(to_tsquery('english', ${ph}) || to_tsquery('simple', ${ph}))`;
}

function groupQuery(s: Sql, group: string[], prefix: boolean) {
  const alts = group.map((term) => {
    const words = tok(term);
    if (words.length === 0) return null;
    return words.map((w) => wordQuery(s, w, prefix && words.length === 1 && w.length >= 4)).join(" && ");
  }).filter(Boolean) as string[];
  return alts.length ? `(${alts.map((a) => `(${a})`).join(" || ")})` : null;
}

export function buildProductQuery(parsed: ParsedQuery, req: SearchRequest, limit: number, mode: "fulltext" | "fuzzy") {
  const s = new Sql();
  const where: string[] = ["p.visibility = 'visible'", "m.status = 'approved'"];
  const country = s.p(req.country);
  where.push(`(m.country = ${country} OR EXISTS (SELECT 1 FROM delivery_options d WHERE d.merchant_id = m.id AND d.country = ${country}))`);
  const currency = req.country === "GB" ? "GBP" : "USD";
  const f = req.filters ?? {};

  // Required term groups: product types and free words.
  const groups: string[][] = [...parsed.termGroups];
  const attrGroups: string[][] = [
    ...parsed.colours.map((c) => COLOURS[c] ?? [c]),
    ...parsed.materials.map((c) => MATERIALS[c] ?? [c]),
    ...parsed.styles.map((c) => STYLES[c] ?? [c]),
  ];
  if (f.colour) attrGroups.push(COLOURS[f.colour] ?? [f.colour]);

  let tsq: string | null = null;
  const parts: string[] = [];
  if (mode === "fulltext") {
    for (const g of [...groups, ...attrGroups]) { const x = groupQuery(s, g, true); if (x) parts.push(x); }
  } else {
    // Typo-tolerant: free words matched by trigram similarity against title + brand; attributes stay strict.
    for (const g of groups) {
      const simParts = g.flatMap(tok).filter((w) => w.length >= 3).map((w) => `word_similarity(${s.p(w)}, lower(p.title || ' ' || coalesce(p.brand_name, ''))) >= 0.5`);
      if (simParts.length) where.push(`(${simParts.join(" OR ")})`);
    }
    for (const g of attrGroups) { const x = groupQuery(s, g, false); if (x) parts.push(x); }
  }
  if (parts.length) {
    tsq = parts.join(" && ");
    where.push(`p.search_vector @@ (${tsq})`);
  }

  const gender = f.gender ?? parsed.gender;
  if (gender) {
    if (gender === "kids") where.push(`(p.gender = 'kids' OR 'kids' = ANY(p.category_slugs))`);
    else {
      const g = s.p(gender);
      where.push(`(p.gender = ${g} OR p.gender = 'unisex' OR (p.gender IS NULL AND ${s.p(gender === "men" ? "mens" : "womens")} = ANY(p.category_slugs)))`);
    }
  }
  const cats = [...new Set([...(parsed.categories ?? []), ...(f.categories ?? [])])].filter((c) => c !== "luxury");
  if (cats.length) {
    const c = s.p(cats);
    where.push(`(p.category_slugs && ${c}::text[] OR m.category_slugs && ${c}::text[])`);
  }
  if (parsed.categories.includes("luxury") || f.categories?.includes("luxury") || parsed.tier === "luxury") {
    where.push(`(m.price_tier IN ('luxury', 'premium') OR 'luxury' = ANY(p.category_slugs) OR 'luxury' = ANY(m.category_slugs))`);
  } else if (parsed.tier === "budget") {
    where.push(`(m.price_tier IN ('budget', 'mid') OR m.price_tier IS NULL)`);
  }
  const sizes = [...parsed.sizes, ...(f.size ? [f.size.toUpperCase()] : [])];
  if (sizes.length) where.push(`p.sizes && ${s.p(sizes)}::text[]`);
  const brands = [...parsed.brands, ...(f.brand ? [f.brand] : [])].map((b) => b.toLowerCase());
  if (brands.length) where.push(`lower(p.brand_name) = ANY(${s.p(brands)}::text[])`);

  const priceMax = f.priceMaxMinor ?? parsed.priceMaxMinor;
  const priceMin = f.priceMinMinor ?? parsed.priceMinMinor;
  if (priceMax != null || priceMin != null) {
    // Prices are only compared in the currency the customer is shopping in; no FX guessing.
    where.push(`p.currency = ${s.p(parsed.currencyHint ?? currency)}`);
    if (priceMax != null) where.push(`p.price_minor <= ${s.p(priceMax)}`);
    if (priceMin != null) where.push(`p.price_minor >= ${s.p(priceMin)}`);
  }
  if (parsed.inStockOnly || f.inStock || f.readyToday || parsed.delivery?.maxDays === 0) where.push("p.in_stock IS TRUE");

  const rawText = s.p(parsed.raw.toLowerCase());
  const rank = tsq
    ? `ts_rank_cd(p.search_vector, ${tsq}, 32) * 4 + similarity(lower(p.title), ${rawText})`
    : `similarity(lower(p.title), ${rawText}) + 0.1`;
  const sql = `
    SELECT p.id, p.merchant_id,
           (${rank}) + CASE WHEN p.in_stock IS TRUE THEN 0.15 WHEN p.in_stock IS FALSE THEN -0.3 ELSE 0 END
                     + CASE WHEN p.image_url IS NOT NULL THEN 0.05 ELSE 0 END AS score
      FROM products p JOIN merchants m ON m.id = p.merchant_id
     WHERE ${where.join("\n       AND ")}
     ORDER BY score DESC, p.updated_at DESC
     LIMIT ${s.p(limit)}`;
  return { sql, params: s.params };
}

export const pgEngine: ProductEngine = {
  name: "postgres",
  async findProducts(parsed, req, limit) {
    const run = async (mode: "fulltext" | "fuzzy") => {
      const { sql, params } = buildProductQuery(parsed, req, limit, mode);
      return (await q<{ id: string; merchant_id: string; score: number }>(sql, params)).map((r) => ({ id: r.id, merchantId: r.merchant_id, score: Number(r.score) }));
    };
    let rows: CandidateProduct[] = await run("fulltext");
    if (rows.length === 0 && parsed.termGroups.length > 0) rows = await run("fuzzy");
    return rows;
  },
};
