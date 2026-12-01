/*
 * Deterministic attribute enrichment: derives categories, gender, colours, materials and styles from
 * the merchant's own titles, tags and product types using the search vocabulary. It only labels
 * what the merchant's text already says; it never adds facts such as stock or price.
 */
import { COLOURS, GENDER_WORDS, MATERIALS, PRODUCT_TYPES, STYLES, CATEGORY_WORDS } from "../search/vocabulary";

const has = (text: string, phrase: string) => new RegExp(`(^|[^a-z])${phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`, "i").test(text);

export function stripHtml(html: string): string {
  return html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<br\s*\/?>|<\/p>|<\/li>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
}

export function normaliseSize(s: string): string {
  const v = s.trim().toUpperCase().replace(/^SIZE\s*/, "").replace(/^(UK|US|EU)\s*/, "");
  const map: Record<string, string> = { SMALL: "S", MEDIUM: "M", LARGE: "L", "X-LARGE": "XL", "EXTRA LARGE": "XL", "XX-LARGE": "XXL", "2XL": "XXL", "X-SMALL": "XS", "EXTRA SMALL": "XS", "3XL": "XXXL" };
  return (map[v] ?? v).slice(0, 20);
}

export function normaliseColour(c: string): string | null {
  const v = c.trim().toLowerCase();
  if (!v) return null;
  for (const [canon, words] of Object.entries(COLOURS)) if (words.includes(v) || words.some((w) => has(v, w))) return canon;
  return v.length <= 20 ? v : null;
}

export function enrich(input: { title: string; description?: string; tags?: string[]; productType?: string; gender?: string | null; ageGroup?: string | null; colours?: string[]; materials?: string[] }) {
  const head = `${input.title} ${(input.tags ?? []).join(" ")} ${input.productType ?? ""}`.toLowerCase();
  const all = `${head} ${(input.description ?? "").slice(0, 600).toLowerCase()}`;
  const categories = new Set<string>();
  for (const g of PRODUCT_TYPES) if (g.terms.some((t) => has(head, t))) g.categories.forEach((c) => categories.add(c));
  for (const [w, c] of Object.entries(CATEGORY_WORDS)) if (w.length > 4 && has(head, w)) categories.add(c);

  let gender: "men" | "women" | "kids" | "unisex" | null = null;
  const g = (input.gender ?? "").toLowerCase(), age = (input.ageGroup ?? "").toLowerCase();
  if (["kids", "toddler", "infant", "newborn"].includes(age)) gender = "kids";
  else if (["male", "men", "mens"].includes(g)) gender = "men";
  else if (["female", "women", "womens"].includes(g)) gender = "women";
  else if (g === "unisex") gender = "unisex";
  else for (const [w, v] of Object.entries(GENDER_WORDS).sort((a, b) => b[0].length - a[0].length)) if (has(head, w)) { gender = v; break; }
  if (gender === "men") categories.add("mens");
  if (gender === "women") categories.add("womens");
  if (gender === "kids") categories.add("kids");

  const colours = new Set<string>((input.colours ?? []).map(normaliseColour).filter(Boolean) as string[]);
  if (colours.size === 0) for (const [canon, words] of Object.entries(COLOURS)) if (words.some((w) => has(head, w))) colours.add(canon);
  const materials = new Set<string>((input.materials ?? []).map((m) => m.toLowerCase().trim()).filter(Boolean));
  for (const [canon, words] of Object.entries(MATERIALS)) if (words.some((w) => has(all, w))) materials.add(canon);
  const styles = new Set<string>();
  for (const [canon, words] of Object.entries(STYLES)) if (words.some((w) => has(head, w))) styles.add(canon);
  return { categories: [...categories], gender, colours: [...colours], materials: [...materials], styleTags: [...styles] };
}

/** "29.99", "29.99 GBP", "£29.99", "1,299.00 USD" -> minor units */
export function parsePrice(raw: unknown): { minor: number; currency: string | null } | null {
  if (raw == null) return null;
  const s = String(raw).trim();
  const m = s.match(/([£$€])?\s*(\d[\d,]*(?:\.\d{1,2})?)\s*([A-Z]{3})?/);
  if (!m) return null;
  const minor = Math.round(parseFloat(m[2].replace(/,/g, "")) * 100);
  if (!Number.isFinite(minor) || minor < 0 || minor > 100_000_000) return null;
  const currency = m[3] ?? (m[1] === "£" ? "GBP" : m[1] === "$" ? "USD" : m[1] === "€" ? "EUR" : null);
  return { minor, currency };
}
