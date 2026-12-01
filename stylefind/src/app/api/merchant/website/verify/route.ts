import { z } from "zod";
import { handle, json, limit, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { verifyWebsite } from "@/lib/merchants";

const schema = z.object({ websiteId: z.string().uuid(), method: z.enum(["dns_txt", "meta_tag", "well_known_file"]) });
export const POST = handle(async (req) => {
  limit(req, "verify", 10, 10 * 60_000);
  const { user, merchant } = await merchantContext();
  const b = await parseBody(req, schema);
  const r = await verifyWebsite(merchant.id, b.websiteId, b.method, user);
  return json(r.ok ? { ok: true, message: `Verified: ${r.detail}` } : { error: r.detail }, r.ok ? 200 : 422);
});
