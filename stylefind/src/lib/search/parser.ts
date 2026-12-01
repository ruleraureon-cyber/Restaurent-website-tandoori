/*
 * Rule-based natural-language query understanding. Runs in microseconds, costs nothing, and is
 * deterministic, so simple queries never need an AI call. Every extracted constraint is reported
 * back to the UI as an editable chip, so customers can see and undo what was understood.
 */
import { CITIES } from "../geo";
import type { Country } from "../money";
import {
  CATEGORY_WORDS, COLOURS, GENDER_WORDS, LETTER_SIZES, MATERIALS, MERCHANT_WORDS, PRODUCT_TYPES, RELATED_TYPES, STOPWORDS, STYLES, TIER_WORDS,
} from "./vocabulary";

export type Tier = "budget" | "mid" | "premium" | "luxury";

export type ParsedQuery = {
  raw: string;
  /** Required term groups; each inner array is a set of equivalent words (OR), groups are ANDed. */
  termGroups: string[][];
  productTypes: string[];          // canonical product type of each matched group
  impliedCategories: string[];     // suggested by product types, used for recommendations only
  categories: string[];            // explicitly requested categories (filters)
  gender: "men" | "women" | "kids" | null;
  colours: string[];
  materials: string[];
  styles: string[];
  sizes: string[];
  brands: string[];
  priceMinMinor: number | null;
  priceMaxMinor: number | null;
  currencyHint: "GBP" | "USD" | null;
  tier: Tier | null;
  nearMe: boolean;
  place: { label: string; lat: number; lng: number; country: Country } | null;
  delivery: { maxDays: number | null; free: boolean; collection: boolean } | null;
  inStockOnly: boolean;
  merchantIntent: boolean;
  merchantType: "physical" | "online" | null;
  understood: string[];            // human-readable chips
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Replaces the first whole-phrase match in `text` and reports whether it matched. */
function take(state: { text: string }, phrase: string | RegExp): RegExpMatchArray | null {
  const re = typeof phrase === "string" ? new RegExp(`(^|\\s)${esc(phrase)}(?=\\s|$)`, "i") : phrase;
  const m = state.text.match(re);
  if (!m) return null;
  state.text = (state.text.slice(0, m.index!) + " " + state.text.slice(m.index! + m[0].length)).replace(/\s+/g, " ").trim();
  return m;
}

function toMinor(amount: string): number {
  return Math.round(parseFloat(amount.replace(/,/g, "")) * 100);
}

export function parseQuery(raw: string, opts: { brands?: string[]; country?: Country } = {}): ParsedQuery {
  const p: ParsedQuery = {
    raw, termGroups: [], productTypes: [], impliedCategories: [], categories: [], gender: null, colours: [], materials: [], styles: [], sizes: [],
    brands: [], priceMinMinor: null, priceMaxMinor: null, currencyHint: null, tier: null, nearMe: false, place: null, delivery: null,
    inStockOnly: false, merchantIntent: false, merchantType: null, understood: [],
  };
  const st = { text: raw.toLowerCase().normalize("NFKC").replace(/[“”"]/g, " ").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().slice(0, 200) };
  const sym = (s: string | undefined) => (s === "£" || s === "gbp" ? "GBP" : s === "$" || s === "usd" ? "USD" : null);

  // ---- price
  let m = take(st, /(?:^|\s)(?:between|from)\s*([£$])?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:and|to|-)\s*([£$])?\s*(\d[\d,]*(?:\.\d+)?)(?:\s*(gbp|usd|pounds?|dollars?|quid|bucks))?(?=\s|$)/i)
    ?? take(st, /(?:^|\s)([£$])\s*(\d[\d,]*(?:\.\d+)?)\s*(?:-|to)\s*([£$])?\s*(\d[\d,]*(?:\.\d+)?)(?=\s|$)/i);
  if (m) {
    p.priceMinMinor = toMinor(m[2]); p.priceMaxMinor = toMinor(m[4]);
    p.currencyHint = sym(m[1]) ?? sym(m[3]) ?? (m[5] ? (/pound|quid|gbp/.test(m[5]) ? "GBP" : "USD") : null);
  }
  m = take(st, /(?:^|\s)(?:under|below|less than|cheaper than|max|maximum|up to|upto|<)\s*([£$])?\s*(\d[\d,]*(?:\.\d+)?)\s*(gbp|usd|pounds?|dollars?|quid|bucks)?(?=\s|$)/i);
  if (m) { p.priceMaxMinor = toMinor(m[2]); p.currencyHint = sym(m[1]) ?? (m[3] ? (/pound|quid|gbp/.test(m[3]) ? "GBP" : "USD") : p.currencyHint); }
  m = take(st, /(?:^|\s)(?:over|above|more than|at least|min|minimum|>)\s*([£$])?\s*(\d[\d,]*(?:\.\d+)?)\s*(gbp|usd|pounds?|dollars?)?(?=\s|$)/i);
  if (m) { p.priceMinMinor = toMinor(m[2]); p.currencyHint = sym(m[1]) ?? p.currencyHint; }
  if (p.priceMaxMinor != null || p.priceMinMinor != null) {
    const s = (p.currencyHint ?? (opts.country === "US" ? "USD" : "GBP")) === "GBP" ? "£" : "$";
    const f = (v: number) => `${s}${(v / 100).toFixed(v % 100 ? 2 : 0)}`;
    p.understood.push(p.priceMinMinor != null && p.priceMaxMinor != null ? `${f(p.priceMinMinor)}–${f(p.priceMaxMinor)}` : p.priceMaxMinor != null ? `Under ${f(p.priceMaxMinor)}` : `Over ${f(p.priceMinMinor!)}`);
  }

  // ---- delivery and availability
  const delivery = { maxDays: null as number | null, free: false, collection: false };
  let hasDelivery = false;
  if (take(st, /(?:^|\s)(?:available|delivered|delivery|arriving|arrive|get it|by)?\s*(?:same[- ]day|today)(?:\s+delivery)?(?=\s|$)/i)) { delivery.maxDays = 0; hasDelivery = true; p.understood.push("Same-day delivery"); }
  else if (take(st, /(?:^|\s)(?:available|delivered|delivery|arriving|arrive|get it|by)?\s*(?:tomorrow|next[- ]day|overnight)(?:\s+delivery)?(?=\s|$)/i)) { delivery.maxDays = 1; hasDelivery = true; p.understood.push("Delivery by tomorrow"); }
  else if (take(st, /(?:^|\s)(?:fast|quick|express|speedy)\s+(?:delivery|shipping)(?=\s|$)/i)) { delivery.maxDays = 2; hasDelivery = true; p.understood.push("Fast delivery (≤2 days)"); }
  if (take(st, /(?:^|\s)free\s+(?:delivery|shipping|postage)(?=\s|$)/i)) { delivery.free = true; hasDelivery = true; p.understood.push("Free delivery"); }
  if (take(st, /(?:^|\s)(?:click\s*(?:&|and)\s*collect|in[- ]store\s+(?:pickup|pick[- ]up|collection)|collection|pick[- ]?up\s+in\s+store|store\s+pickup)(?=\s|$)/i)) { delivery.collection = true; hasDelivery = true; p.understood.push("Store collection"); }
  if (hasDelivery) p.delivery = delivery;
  if (take(st, /(?:^|\s)(?:in[- ]stock|available\s+now|available)(?=\s|$)/i)) { p.inStockOnly = true; p.understood.push("In stock"); }

  // ---- location
  if (take(st, /(?:^|\s)(?:near\s+me|nearby|close\s+to\s+me|around\s+me|local|near\s+here)(?=\s|$)/i)) { p.nearMe = true; p.understood.push("Near you"); }
  m = st.text.match(/(?:^|\s)(?:in|near|around)\s+([a-z][a-z .'-]{1,30})$/i) ?? st.text.match(/(?:^|\s)(?:in|near|around)\s+([a-z][a-z'-]+(?:\s+[a-z][a-z'-]+){0,2})(?=\s|$)/i);
  if (m) {
    // Try the longest city-name prefix of the captured phrase.
    const words = m[1].trim().split(" ");
    for (let n = Math.min(3, words.length); n >= 1; n--) {
      const cand = words.slice(0, n).join(" ");
      const city = CITIES.find((c) => c.names.includes(cand));
      if (city) {
        take(st, new RegExp(`(?:^|\\s)(?:in|near|around)\\s+${esc(cand)}(?=\\s|$)`, "i"));
        p.place = { label: city.label, lat: city.lat, lng: city.lng, country: city.country };
        p.understood.push(`In ${city.label}`);
        break;
      }
    }
  }
  if (take(st, /(?:^|\s)online(?:\s+only)?(?=\s|$)/i)) { p.merchantType = "online"; p.understood.push("Online shops"); }
  else if (take(st, /(?:^|\s)(?:physical|high[- ]street|bricks?[- ]and[- ]mortar)(?=\s|$)/i)) { p.merchantType = "physical"; p.understood.push("Physical shops"); }

  // ---- sizes ("size 9", "uk 10", "waist 32", "size m", "xl")
  for (;;) {
    m = take(st, /(?:^|\s)(?:size|sz|uk|us|eu|waist)\s*(\d{1,2}(?:\.5)?|xxs|xs|s|m|l|xl|xxl|xxxl|2xl|3xl|small|medium|large|extra small|extra large)(?=\s|$)/i);
    if (!m) break;
    const v = m[1].toLowerCase();
    p.sizes.push(LETTER_SIZES[v] ?? v.toUpperCase());
  }
  m = take(st, /(?:^|\s)(xxs|xs|xl|xxl|xxxl|2xl|3xl)(?=\s|$)/i);
  if (m) p.sizes.push(LETTER_SIZES[m[1].toLowerCase()]);
  if (p.sizes.length) p.understood.push(`Size ${p.sizes.join(", ")}`);

  // ---- tier
  for (const [w, tier] of Object.entries(TIER_WORDS).sort((a, b) => b[0].length - a[0].length)) {
    if (take(st, w)) { p.tier = tier; p.understood.push(tier === "budget" ? "Affordable" : tier === "luxury" ? "Luxury" : "Premium"); if (tier === "luxury") p.categories.push("luxury"); break; }
  }

  // ---- gender
  for (const [w, g] of Object.entries(GENDER_WORDS).sort((a, b) => b[0].length - a[0].length)) {
    if (take(st, w)) { p.gender = p.gender ?? g; }
  }
  if (p.gender) p.understood.push(p.gender === "men" ? "Men's" : p.gender === "women" ? "Women's" : "Kids'");

  // ---- multi-word phrases first: product types, colours, materials, styles (longest first)
  const phraseTable: { phrase: string; kind: "type" | "colour" | "material" | "style"; canon: string; idx?: number }[] = [];
  PRODUCT_TYPES.forEach((g, idx) => g.terms.forEach((t) => phraseTable.push({ phrase: t, kind: "type", canon: g.terms[0], idx })));
  for (const [c, ws] of Object.entries(COLOURS)) ws.forEach((w) => phraseTable.push({ phrase: w, kind: "colour", canon: c }));
  for (const [c, ws] of Object.entries(MATERIALS)) ws.forEach((w) => phraseTable.push({ phrase: w, kind: "material", canon: c }));
  for (const [c, ws] of Object.entries(STYLES)) ws.forEach((w) => phraseTable.push({ phrase: w, kind: "style", canon: c }));
  phraseTable.sort((a, b) => b.phrase.length - a.phrase.length);
  for (const e of phraseTable) {
    while (take(st, e.phrase)) {
      if (e.kind === "type" && e.idx != null) {
        if (!p.productTypes.includes(e.canon)) {
          p.productTypes.push(e.canon);
          const related = (RELATED_TYPES[e.canon] ?? []).flatMap((r) => PRODUCT_TYPES.find((g) => g.terms[0] === r)?.terms ?? []);
          p.termGroups.push([...PRODUCT_TYPES[e.idx].terms, ...related].filter((t) => t.split(" ").length <= 2));
          for (const c of PRODUCT_TYPES[e.idx].categories) if (!p.impliedCategories.includes(c)) p.impliedCategories.push(c);
        }
      } else if (e.kind === "colour" && !p.colours.includes(e.canon)) p.colours.push(e.canon);
      else if (e.kind === "material" && !p.materials.includes(e.canon)) p.materials.push(e.canon);
      else if (e.kind === "style" && !p.styles.includes(e.canon)) p.styles.push(e.canon);
    }
  }
  p.colours.forEach((c) => p.understood.push(c[0].toUpperCase() + c.slice(1)));
  p.materials.forEach((c) => p.understood.push(c[0].toUpperCase() + c.slice(1)));
  p.styles.forEach((c) => p.understood.push(c[0].toUpperCase() + c.slice(1)));
  p.productTypes.forEach((c) => p.understood.push(c[0].toUpperCase() + c.slice(1)));

  // ---- brands (known brand names from the index)
  for (const b of [...(opts.brands ?? [])].sort((a, b) => b.length - a.length)) {
    if (b.length >= 2 && take(st, b.toLowerCase())) { p.brands.push(b); p.understood.push(b); }
  }

  // ---- explicit categories and merchant intent
  for (const w of st.text.split(" ")) {
    if (CATEGORY_WORDS[w] && !p.categories.includes(CATEGORY_WORDS[w])) { p.categories.push(CATEGORY_WORDS[w]); take(st, w); }
  }
  for (const c of p.categories) if (c !== "luxury" || p.tier !== "luxury") p.understood.push(c[0].toUpperCase() + c.slice(1));
  for (const w of [...st.text.split(" ")]) if (MERCHANT_WORDS.has(w)) { p.merchantIntent = true; take(st, w); }

  // ---- remaining free-text terms
  const rest = st.text.split(/[\s,/]+/).map((w) => w.replace(/^[^a-z0-9£$]+|[^a-z0-9]+$/gi, "")).filter((w) => w && !STOPWORDS.has(w) && !/^[£$]?\d+$/.test(w));
  for (const w of rest) if (w.length >= 2) p.termGroups.push([w]);

  // Shop-finding query with no product words: "affordable clothing stores near me".
  if (p.merchantIntent && p.productTypes.length > 0) p.merchantIntent = false;
  return p;
}

/** True when the parser extracted nothing useful (candidate for the optional AI interpreter). */
export function isUnderstood(p: ParsedQuery): boolean {
  return p.termGroups.length > 0 || p.categories.length > 0 || p.colours.length > 0 || p.brands.length > 0 || p.merchantIntent || p.gender != null || p.tier != null;
}
