import { z } from "zod";
import { handle, json, limit, parseBody } from "@/lib/api";
import { one } from "@/lib/db";

const schema = z.object({
  merchantId: z.string().uuid().optional(), productId: z.string().uuid().optional(),
  reason: z.enum(["counterfeit", "misleading", "wrong_price", "broken_link", "offensive", "scam", "other"]),
  details: z.string().trim().max(2000).optional().nullable(),
}).refine((d) => d.merchantId || d.productId, "Missing listing");

export const POST = handle(async (req) => {
  limit(req, "report", 5, 10 * 60_000);
  const b = await parseBody(req, schema);
  const r = await one<{ id: string }>(`INSERT INTO listing_reports (merchant_id, product_id, reason, details)
    SELECT $1, $2, $3, $4 WHERE ($1::uuid IS NULL OR EXISTS (SELECT 1 FROM merchants WHERE id=$1)) AND ($2::uuid IS NULL OR EXISTS (SELECT 1 FROM products WHERE id=$2)) RETURNING id`,
    [b.merchantId ?? null, b.productId ?? null, b.reason, b.details ?? null]);
  if (!r) return json({ error: "Listing not found" }, 404);
  return json({ ok: true }, 201);
});
