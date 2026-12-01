/*
 * Catalogue connectors. Each turns a merchant-authorised source into NormProducts.
 *  - shopify     : public storefront /products.json, or the Admin API when the merchant supplies a token
 *  - woocommerce : public Store API (/wp-json/wc/store/v1/products)
 *  - magento     : REST API with a merchant integration token
 *  - wix         : Wix's Google product feed (XML) - Wix Stores' REST API requires an approved Wix app
 *  - csv_feed / xml_feed : Google Merchant Center-style feeds
 *  - custom_api  : STYLEFIND JSON feed format (docs/MERCHANT_FEED_SPEC.md)
 *  - firecrawl   : optional extraction from merchant pages the merchant authorised; stock is never inferred
 */
import { z } from "zod";
import { env } from "../env";
import { safeFetch } from "../net";
import { parseCsv, rowsToProducts } from "./csv";
import { xmlToProducts } from "./xml";
import { enrich, normaliseSize, parsePrice, stripHtml } from "./enrich";
import type { FetchResult, IntegrationConfig, NormProduct, NormVariant } from "./types";

const MAX_PAGES = 40;

async function getJson(url: string, headers?: Record<string, string>) {
  const r = await safeFetch(url, { accept: "application/json", headers });
  if (r.status === 401 || r.status === 403) throw new Error(`Access denied by ${new URL(url).host} (${r.status}). Check the credentials or permissions.`);
  if (r.status === 404) throw new Error(`Not found: ${url}`);
  if (r.status >= 400) throw new Error(`${new URL(url).host} returned HTTP ${r.status}`);
  try { return { data: JSON.parse(r.body), link: "" }; } catch { throw new Error(`Response from ${new URL(url).host} was not JSON`); }
}

// ------------------------------------------------------------------ Shopify
type ShopifyProduct = {
  id: number; title: string; handle: string; body_html: string | null; vendor: string | null; product_type: string | null; tags: string[] | string;
  status?: string; variants: { id: number; title: string; price: string; compare_at_price: string | null; available?: boolean; inventory_quantity?: number; option1: string | null; option2: string | null; option3: string | null; sku: string | null }[];
  images: { src: string }[]; options: { name: string; values: string[] }[];
};

export function normaliseShopify(products: ShopifyProduct[], origin: string, currency: string): NormProduct[] {
  return products.filter((p) => !p.status || p.status === "active").map((p) => {
    const tags = Array.isArray(p.tags) ? p.tags : (p.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const optIdx = (re: RegExp) => p.options?.findIndex((o) => re.test(o.name)) ?? -1;
    const sizeIdx = optIdx(/size/i), colourIdx = optIdx(/colou?r/i);
    const opt = (v: ShopifyProduct["variants"][number], i: number) => (i < 0 ? null : [v.option1, v.option2, v.option3][i]);
    const variants: NormVariant[] = p.variants.map((v) => ({
      externalId: String(v.id), title: v.title, sku: v.sku ?? undefined, size: opt(v, sizeIdx) ? normaliseSize(opt(v, sizeIdx)!) : undefined,
      colour: opt(v, colourIdx) ?? undefined, priceMinor: parsePrice(v.price)?.minor ?? 0,
      inStock: typeof v.available === "boolean" ? v.available : typeof v.inventory_quantity === "number" ? v.inventory_quantity > 0 : null,
      quantity: v.inventory_quantity ?? null,
    }));
    const description = stripHtml(p.body_html ?? "").slice(0, 5000);
    const colours = colourIdx >= 0 ? p.options[colourIdx].values : [];
    const e = enrich({ title: p.title, description, tags, productType: p.product_type ?? "", colours });
    const minPrice = Math.min(...variants.map((v) => v.priceMinor));
    const compare = Math.max(0, ...p.variants.map((v) => parsePrice(v.compare_at_price)?.minor ?? 0));
    return {
      externalId: String(p.id), title: p.title.slice(0, 300), description, url: `${origin}/products/${encodeURIComponent(p.handle)}`,
      imageUrl: p.images?.[0]?.src ?? null, brand: p.vendor || null, categories: e.categories, gender: e.gender, colours: e.colours,
      sizes: [...new Set(variants.map((v) => v.size).filter(Boolean) as string[])], materials: e.materials, styleTags: e.styleTags,
      priceMinor: minPrice, compareAtMinor: compare > minPrice ? compare : null, currency,
      inStock: variants.some((v) => v.inStock === true) ? true : variants.every((v) => v.inStock === false) ? false : null, variants,
    };
  });
}

async function fetchShopify(cfg: IntegrationConfig): Promise<FetchResult> {
  const base = new URL(cfg.feedUrl).origin;
  const warnings: string[] = [];
  const all: ShopifyProduct[] = [];
  if (cfg.credentials) {
    // Admin API: paginate with since_id (ascending ids), which needs no Link-header parsing.
    let sinceId = 0;
    for (let i = 0; i < MAX_PAGES; i++) {
      const r = await safeFetch(`${base}/admin/api/2025-07/products.json?limit=250&status=active&since_id=${sinceId}`,
        { accept: "application/json", headers: { "X-Shopify-Access-Token": cfg.credentials } });
      if (r.status >= 400) throw new Error(`Shopify Admin API returned HTTP ${r.status}`);
      const batch = (JSON.parse(r.body).products ?? []) as ShopifyProduct[];
      all.push(...batch);
      if (batch.length < 250) break;
      sinceId = Math.max(...batch.map((p) => p.id));
    }
  } else {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const { data } = await getJson(`${base}/products.json?limit=250&page=${page}`);
      const batch = (data.products ?? []) as ShopifyProduct[];
      all.push(...batch);
      if (batch.length < 250) break;
      if (page === MAX_PAGES) warnings.push(`Stopped after ${MAX_PAGES} pages`);
    }
  }
  return { products: normaliseShopify(all, cfg.siteOrigin, cfg.currency), warnings, source: "shopify" };
}

// ------------------------------------------------------------------ WooCommerce Store API
type WooProduct = {
  id: number; name: string; permalink: string; description: string; short_description: string; sku: string;
  prices: { price: string; regular_price: string; sale_price: string; currency_code: string; currency_minor_unit: number };
  images: { src: string }[]; categories: { name: string; slug: string }[]; tags: { name: string }[];
  attributes: { name: string; terms: { name: string }[] }[]; is_in_stock: boolean; is_purchasable?: boolean; brands?: { name: string }[];
};

export function normaliseWoo(products: WooProduct[]): NormProduct[] {
  return products.map((p) => {
    const unit = 10 ** (p.prices.currency_minor_unit ?? 2);
    const toMinor = (s: string) => Math.round((Number(s) / unit) * 100);
    const attr = (re: RegExp) => p.attributes?.find((a) => re.test(a.name))?.terms.map((t) => t.name) ?? [];
    const description = stripHtml(p.description || p.short_description || "").slice(0, 5000);
    const e = enrich({ title: p.name, description, tags: [...p.tags.map((t) => t.name), ...p.categories.map((c) => c.name)], colours: attr(/colou?r/i), materials: attr(/material/i) });
    const price = toMinor(p.prices.price), regular = toMinor(p.prices.regular_price);
    const sizes = attr(/size/i).map(normaliseSize);
    return {
      externalId: String(p.id), title: stripHtml(p.name).slice(0, 300), description, url: p.permalink, imageUrl: p.images?.[0]?.src ?? null,
      brand: p.brands?.[0]?.name ?? attr(/brand/i)[0] ?? null, categories: e.categories, gender: e.gender, colours: e.colours, sizes,
      materials: e.materials, styleTags: e.styleTags, priceMinor: price, compareAtMinor: regular > price ? regular : null,
      currency: p.prices.currency_code, inStock: typeof p.is_in_stock === "boolean" ? p.is_in_stock : null,
      variants: [{ externalId: String(p.id), sku: p.sku || undefined, priceMinor: price, inStock: p.is_in_stock ?? null }],
    };
  });
}

async function fetchWoo(cfg: IntegrationConfig): Promise<FetchResult> {
  const base = new URL(cfg.feedUrl).origin;
  const all: WooProduct[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data } = await getJson(`${base}/wp-json/wc/store/v1/products?per_page=100&page=${page}`);
    if (!Array.isArray(data)) throw new Error("WooCommerce Store API did not return a product list");
    all.push(...data);
    if (data.length < 100) break;
  }
  return { products: normaliseWoo(all), warnings: [], source: "woocommerce" };
}

// ------------------------------------------------------------------ Magento / Adobe Commerce
async function fetchMagento(cfg: IntegrationConfig): Promise<FetchResult> {
  if (!cfg.credentials) throw new Error("Magento needs an integration access token (System > Integrations in the Magento admin)");
  const base = new URL(cfg.feedUrl).origin;
  const out: NormProduct[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data } = await getJson(`${base}/rest/V1/products?searchCriteria[pageSize]=100&searchCriteria[currentPage]=${page}&searchCriteria[filterGroups][0][filters][0][field]=status&searchCriteria[filterGroups][0][filters][0][value]=1`,
      { authorization: `Bearer ${cfg.credentials}` });
    const items = (data.items ?? []) as { sku: string; name: string; price: number; custom_attributes?: { attribute_code: string; value: string }[]; extension_attributes?: { stock_item?: { is_in_stock: boolean; qty: number } } }[];
    for (const it of items) {
      const ca = (k: string) => it.custom_attributes?.find((a) => a.attribute_code === k)?.value ?? "";
      const description = stripHtml(ca("description") || ca("short_description")).slice(0, 5000);
      const e = enrich({ title: it.name, description });
      const priceMinor = Math.round(Number(it.price) * 100);
      const stock = it.extension_attributes?.stock_item?.is_in_stock;
      out.push({
        externalId: it.sku, title: it.name, description, url: `${base}/${ca("url_key")}.html`, imageUrl: ca("image") ? `${base}/media/catalog/product${ca("image")}` : null,
        brand: ca("manufacturer") || null, ...e, sizes: [], priceMinor, compareAtMinor: null, currency: cfg.currency,
        inStock: typeof stock === "boolean" ? stock : null, variants: [{ externalId: it.sku, priceMinor, inStock: typeof stock === "boolean" ? stock : null }],
      });
    }
    if (items.length < 100) break;
  }
  return { products: out, warnings: [], source: "magento" };
}

// ------------------------------------------------------------------ STYLEFIND JSON feed
const JsonFeedProduct = z.object({
  id: z.string().min(1).max(200), title: z.string().min(1).max(300), description: z.string().max(10000).optional().default(""),
  url: z.string().url(), image_url: z.string().url().optional().nullable(), brand: z.string().max(100).optional().nullable(),
  price: z.number().nonnegative(), compare_at_price: z.number().nonnegative().optional().nullable(), currency: z.string().length(3),
  in_stock: z.boolean().optional().nullable(), gender: z.enum(["men", "women", "kids", "unisex"]).optional().nullable(),
  colours: z.array(z.string()).optional().default([]), sizes: z.array(z.string()).optional().default([]),
  materials: z.array(z.string()).optional().default([]), tags: z.array(z.string()).optional().default([]), category: z.string().optional(),
});
async function fetchJsonFeed(cfg: IntegrationConfig): Promise<FetchResult> {
  const { data } = await getJson(cfg.feedUrl, cfg.credentials ? { authorization: `Bearer ${cfg.credentials}` } : undefined);
  const list = Array.isArray(data) ? data : data.products;
  if (!Array.isArray(list)) throw new Error("JSON feed must be an array or { products: [...] }");
  const warnings: string[] = [];
  const products: NormProduct[] = [];
  list.forEach((raw: unknown, i: number) => {
    const r = JsonFeedProduct.safeParse(raw);
    if (!r.success) { warnings.push(`Item ${i}: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}`); return; }
    const p = r.data;
    const e = enrich({ title: p.title, description: p.description, tags: p.tags, productType: p.category, gender: p.gender, colours: p.colours, materials: p.materials });
    const priceMinor = Math.round(p.price * 100);
    products.push({
      externalId: p.id, title: p.title, description: stripHtml(p.description), url: p.url, imageUrl: p.image_url ?? null, brand: p.brand ?? null,
      ...e, gender: p.gender ?? e.gender, sizes: p.sizes.map(normaliseSize), priceMinor,
      compareAtMinor: p.compare_at_price ? Math.round(p.compare_at_price * 100) : null, currency: p.currency.toUpperCase(),
      inStock: p.in_stock ?? null, variants: [{ externalId: p.id, priceMinor, inStock: p.in_stock ?? null }],
    });
  });
  return { products, warnings, source: "json_feed" };
}

// ------------------------------------------------------------------ Firecrawl (optional)
async function fetchFirecrawl(cfg: IntegrationConfig): Promise<FetchResult> {
  if (!env.firecrawlKey) throw new Error("FIRECRAWL_API_KEY is not configured; Firecrawl extraction is unavailable");
  const schema = {
    type: "object",
    properties: { products: { type: "array", items: { type: "object", properties: {
      title: { type: "string" }, url: { type: "string" }, image_url: { type: "string" }, price: { type: "string" }, currency: { type: "string" },
      brand: { type: "string" }, colour: { type: "string" }, sizes: { type: "array", items: { type: "string" } } }, required: ["title", "url", "price"] } } },
    required: ["products"],
  };
  const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST", signal: AbortSignal.timeout(90_000),
    headers: { authorization: `Bearer ${env.firecrawlKey}`, "content-type": "application/json" },
    body: JSON.stringify({ url: cfg.feedUrl, formats: [{ type: "json", schema, prompt: "List every product shown on this page exactly as displayed. Do not guess missing values." }], onlyMainContent: true }),
  });
  if (!res.ok) throw new Error(`Firecrawl returned HTTP ${res.status}`);
  const body = await res.json();
  const items = (body?.data?.json?.products ?? []) as { title: string; url: string; image_url?: string; price: string; currency?: string; brand?: string; colour?: string; sizes?: string[] }[];
  const warnings = ["Extracted by crawling: stock availability is not known and is shown as unknown."];
  const products: NormProduct[] = [];
  for (const it of items) {
    const price = parsePrice(`${it.price} ${it.currency ?? ""}`);
    if (!price) continue;
    let url: string;
    try { url = new URL(it.url, cfg.feedUrl).toString(); } catch { continue; }
    const e = enrich({ title: it.title, colours: it.colour ? [it.colour] : [] });
    products.push({
      externalId: url, title: it.title.slice(0, 300), description: "", url, imageUrl: it.image_url ?? null, brand: it.brand ?? null, ...e,
      sizes: (it.sizes ?? []).map(normaliseSize), priceMinor: price.minor, compareAtMinor: null, currency: price.currency ?? cfg.currency,
      inStock: null, variants: [{ externalId: url, priceMinor: price.minor, inStock: null }],
    });
  }
  return { products, warnings, source: "firecrawl" };
}

// ------------------------------------------------------------------ dispatcher
export async function fetchCatalogue(cfg: IntegrationConfig): Promise<FetchResult> {
  switch (cfg.kind) {
    case "shopify": return fetchShopify(cfg);
    case "woocommerce": return fetchWoo(cfg);
    case "magento": return fetchMagento(cfg);
    case "custom_api": return fetchJsonFeed(cfg);
    case "firecrawl": return fetchFirecrawl(cfg);
    case "csv_feed": {
      const r = await safeFetch(cfg.feedUrl, { accept: "text/csv,text/plain,*/*" });
      if (r.status >= 400) throw new Error(`Feed returned HTTP ${r.status}`);
      const warnings: string[] = [];
      return { products: rowsToProducts(parseCsv(r.body), cfg.currency, warnings), warnings, source: "csv" };
    }
    case "xml_feed":
    case "wix": {
      const r = await safeFetch(cfg.feedUrl, { accept: "application/xml,text/xml,*/*" });
      if (r.status >= 400) throw new Error(`Feed returned HTTP ${r.status}`);
      const warnings: string[] = [];
      return { products: xmlToProducts(r.body, cfg.currency, warnings), warnings, source: "xml" };
    }
  }
}

export const INTEGRATION_LABELS: Record<string, { label: string; hint: string; needsCredentials: "no" | "optional" | "yes"; urlLabel: string }> = {
  shopify: { label: "Shopify", hint: "Your store's public product catalogue (/products.json). Optionally add an Admin API token for unpublished-safe access.", needsCredentials: "optional", urlLabel: "Store URL" },
  woocommerce: { label: "WooCommerce", hint: "Uses the public WooCommerce Store API (WooCommerce 6+).", needsCredentials: "no", urlLabel: "Store URL" },
  magento: { label: "Magento / Adobe Commerce", hint: "Needs an integration access token with read access to Catalog.", needsCredentials: "yes", urlLabel: "Store URL" },
  wix: { label: "Wix (product feed)", hint: "Use the Google product feed URL from Wix Stores' marketing integrations.", needsCredentials: "no", urlLabel: "Feed URL" },
  csv_feed: { label: "CSV / TSV feed", hint: "Google Merchant Center column names (id, title, link, image_link, price, availability, brand, color, size...).", needsCredentials: "no", urlLabel: "Feed URL" },
  xml_feed: { label: "XML feed (Google Shopping)", hint: "RSS 2.0 or Atom with the g: namespace.", needsCredentials: "no", urlLabel: "Feed URL" },
  custom_api: { label: "STYLEFIND JSON feed / your API", hint: "See the merchant feed specification. A bearer token is optional.", needsCredentials: "optional", urlLabel: "Endpoint URL" },
  firecrawl: { label: "Page extraction (Firecrawl)", hint: "Only for pages you own. Stock is never inferred from crawled pages.", needsCredentials: "no", urlLabel: "Collection page URL" },
};
