/*
 * Optional AI interpretation of a search the rule-based parser could not understand
 * (e.g. "something to wear to a summer wedding"). The model only rewrites the query into plain
 * shopping terms; it never produces products, prices, stock or delivery facts. The rewrite is then
 * run through the same parser and the same index, so results are still real indexed products.
 */
import { complete } from "./claude";
import type { Country } from "../money";

const SYSTEM = `You rewrite a shopper's clothing request into a short search query for a fashion search engine.
Rules:
- Output ONLY the rewritten query on one line, max 10 words, lowercase. No quotes, no explanation.
- Use plain product words (e.g. "linen shirt", "midi dress", "chelsea boots"), plus gender, colour, size or price only if the shopper gave them.
- Never invent brands, shops, prices, stock or delivery promises.
- If the request is not about clothing, shoes or accessories, output exactly: none`;

export async function interpretWithAI(query: string, country: Country): Promise<string | null> {
  const out = await complete(SYSTEM, `Country: ${country === "GB" ? "United Kingdom" : "United States"}\nRequest: ${query.slice(0, 300)}`, 256);
  if (!out) return null;
  const line = out.split("\n")[0].trim().toLowerCase().replace(/["“”]/g, "").slice(0, 100);
  if (!line || line === "none" || line === query.trim().toLowerCase()) return null;
  return line;
}
