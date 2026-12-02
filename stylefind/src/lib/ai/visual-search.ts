/*
 * Snap & Find: the model describes the garment in a photo as shopping terms. The description is
 * then run through the normal search over real retailer catalogues; the model never returns products.
 * Photos are processed in memory and not stored.
 */
import { z } from "zod";
import { completeWithImage } from "./claude";

const SYSTEM = `You identify clothing, shoes and accessories in a photo for a fashion search engine.
Reply with ONLY a JSON object, no prose:
{"items":[{"query":"<3-8 lowercase shopping words: colour, material, style, product type, e.g. 'black leather biker jacket'>","label":"<short human label>","gender":"men|women|kids|unisex|null"}],"note":"<optional short note>"}
Rules: list up to 3 distinct visible items, most prominent first. Use common UK/US product words. Never guess brands from logos unless clearly legible.
Do not describe the person (no age, body, ethnicity). If there is no clothing, return {"items":[],"note":"No clothing found"}.`;

const Out = z.object({
  items: z.array(z.object({ query: z.string().min(2).max(80), label: z.string().max(60), gender: z.enum(["men", "women", "kids", "unisex"]).nullable().optional() })).max(3),
  note: z.string().max(200).optional(),
});
export type VisualResult = z.infer<typeof Out>;

export async function describeOutfit(base64: string, mediaType: "image/jpeg" | "image/png" | "image/webp"): Promise<VisualResult | null> {
  const out = await completeWithImage(SYSTEM, "Identify the clothing items in this photo.", { base64, mediaType });
  if (!out) return null;
  const json = out.slice(out.indexOf("{"), out.lastIndexOf("}") + 1);
  try {
    const r = Out.parse(JSON.parse(json));
    r.items = r.items.map((i) => ({ ...i, query: i.query.toLowerCase().replace(/[^a-z0-9 '\-£$]/g, "").trim() })).filter((i) => i.query.length > 1);
    return r;
  } catch { return null; }
}
