/* RFC 4180 CSV / TSV parser and Google Merchant Center-style feed normaliser. */
import type { NormProduct } from "./types";
import { enrich, normaliseColour, normaliseSize, parsePrice, stripHtml } from "./enrich";

export function parseCsv(text: string): Record<string, string>[] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.slice(0, src.indexOf("\n") === -1 ? undefined : src.indexOf("\n"));
  const delim = (firstLine.match(/\t/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [], field = "", inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += ch;
    } else if (ch === '"' && field === "") inQ = true;
    else if (ch === delim) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c !== "")) rows.push(row);
  if (rows.length < 1) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/^g:/, "").replace(/\s+/g, "_"));
  return rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const ALIASES: Record<string, string[]> = {
  id: ["id", "sku", "product_id", "item_id"], title: ["title", "name", "product_name"], description: ["description", "body", "body_html"],
  link: ["link", "url", "product_url"], image_link: ["image_link", "image", "image_url", "img"], price: ["price", "regular_price"],
  sale_price: ["sale_price"], availability: ["availability", "stock_status", "in_stock"], brand: ["brand", "vendor", "manufacturer"],
  color: ["color", "colour"], size: ["size", "sizes"], gender: ["gender"], age_group: ["age_group"], product_type: ["product_type", "category", "type"],
  material: ["material"], item_group_id: ["item_group_id", "parent_id", "group_id"], quantity: ["quantity", "stock", "inventory"],
};
const pick = (r: Record<string, string>, k: string) => { for (const a of ALIASES[k]) if (r[a] != null && r[a] !== "") return r[a]; return ""; };

export function availabilityToBool(v: string): boolean | null {
  const s = v.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["in_stock", "instock", "true", "yes", "1", "available", "limited_availability"].includes(s)) return true;
  if (["out_of_stock", "outofstock", "false", "no", "0", "sold_out", "discontinued"].includes(s)) return false;
  return null; // preorder / backorder / unknown: do not claim either way
}

/** Rows (from CSV or XML) -> products, grouping variants by item_group_id. */
export function rowsToProducts(rows: Record<string, string>[], defaultCurrency: string, warnings: string[]): NormProduct[] {
  const groups = new Map<string, Record<string, string>[]>();
  rows.forEach((r, i) => {
    const id = pick(r, "id");
    if (!id || !pick(r, "title") || !pick(r, "link")) { warnings.push(`Row ${i + 2}: missing id, title or link; skipped`); return; }
    const key = pick(r, "item_group_id") || id;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  });
  const out: NormProduct[] = [];
  for (const [key, rs] of groups) {
    const first = rs[0];
    const variants = rs.map((r) => {
      const price = parsePrice(pick(r, "sale_price") || pick(r, "price"));
      const qty = pick(r, "quantity");
      return { externalId: pick(r, "id"), size: pick(r, "size") ? normaliseSize(pick(r, "size")) : undefined, colour: pick(r, "color") || undefined,
        priceMinor: price?.minor ?? -1, inStock: availabilityToBool(pick(r, "availability")) ?? (qty ? Number(qty) > 0 : null), quantity: qty ? Number(qty) : null, currency: price?.currency };
    }).filter((v) => v.priceMinor >= 0);
    if (!variants.length) { warnings.push(`${key}: no valid price; skipped`); continue; }
    const currency = variants.find((v) => v.currency)?.currency ?? defaultCurrency;
    const regular = parsePrice(pick(first, "price"));
    const title = pick(first, "title").slice(0, 300);
    const description = stripHtml(pick(first, "description")).slice(0, 5000);
    const colours = [...new Set(rs.map((r) => pick(r, "color")).filter(Boolean).flatMap((c) => c.split(/[/,]/)))];
    const e = enrich({ title, description, productType: pick(first, "product_type"), gender: pick(first, "gender"), ageGroup: pick(first, "age_group"), colours, materials: pick(first, "material") ? [pick(first, "material")] : [] });
    const minPrice = Math.min(...variants.map((v) => v.priceMinor));
    const stock = variants.some((v) => v.inStock === true) ? true : variants.every((v) => v.inStock === false) ? false : null;
    const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean) as string[])];
    if (!sizes.length && pick(first, "size")) sizes.push(...pick(first, "size").split(/[,|/]/).map(normaliseSize).filter(Boolean));
    out.push({
      externalId: key, title, description, url: pick(first, "link"), imageUrl: pick(first, "image_link") || null, brand: pick(first, "brand") || null,
      categories: e.categories, gender: e.gender, colours: e.colours.length ? e.colours : colours.map(normaliseColour).filter(Boolean) as string[],
      sizes, materials: e.materials, styleTags: e.styleTags, priceMinor: minPrice,
      compareAtMinor: regular && regular.minor > minPrice ? regular.minor : null, currency, inStock: stock,
      variants: variants.map(({ currency: _c, ...v }) => v),
    });
  }
  return out;
}
