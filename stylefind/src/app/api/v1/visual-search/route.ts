/* POST /api/v1/visual-search  { image: base64 (no data: prefix), mediaType } -> suggested searches. */
import { z } from "zod";
import { handle, json, limit, parseBody, HttpError } from "@/lib/api";
import { env } from "@/lib/env";
import { describeOutfit } from "@/lib/ai/visual-search";

const schema = z.object({
  image: z.string().min(100).max(5_600_000).regex(/^[A-Za-z0-9+/=]+$/, "Invalid image data"),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp"]),
});
export const POST = handle(async (req) => {
  limit(req, "visual", 10, 10 * 60_000);
  if (!env.anthropicKey) throw new HttpError(503, "Photo search isn't switched on yet on this site. Try describing the item instead.");
  const b = await parseBody(req, schema);
  const r = await describeOutfit(b.image, b.mediaType);
  if (!r) throw new HttpError(502, "We couldn't read that photo. Try a clearer, well-lit picture of the item.");
  if (!r.items.length) return json({ items: [], note: r.note ?? "We couldn't spot any clothing in that photo." });
  return json(r);
});
