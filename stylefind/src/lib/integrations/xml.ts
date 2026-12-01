/* Minimal, dependency-free reader for Google Shopping RSS/Atom product feeds (g: namespace). */
import { rowsToProducts } from "./csv";
import type { NormProduct } from "./types";

function decode(s: string): string {
  return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&").trim();
}

export function parseXmlItems(xml: string): Record<string, string>[] {
  if (/<!DOCTYPE[^>]*\[/i.test(xml)) throw new Error("XML feeds with inline DTDs are not accepted"); // XXE / entity-expansion guard
  const items = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) ?? [];
  return items.map((it) => {
    const row: Record<string, string> = {};
    const re = /<([a-zA-Z_][\w:.-]*)(\s[^>]*)?>([\s\S]*?)<\/\1>/g;
    let m: RegExpExecArray | null;
    const inner = it.replace(/^<(item|entry)\b[^>]*>|<\/(item|entry)>$/gi, "");
    while ((m = re.exec(inner))) {
      const key = m[1].toLowerCase().replace(/^g:/, "");
      if (key === "item" || key === "entry") continue;
      const val = decode(m[3]);
      if (key === "link" && !val && m[2]) { const href = m[2].match(/href="([^"]+)"/); if (href) row.link = href[1]; continue; }
      if (row[key] == null) row[key] = val;
    }
    if (!row.link) { const lk = inner.match(/<link[^>]*href="([^"]+)"/i); if (lk) row.link = lk[1]; }
    return row;
  });
}

export function xmlToProducts(xml: string, currency: string, warnings: string[]): NormProduct[] {
  return rowsToProducts(parseXmlItems(xml), currency, warnings);
}
