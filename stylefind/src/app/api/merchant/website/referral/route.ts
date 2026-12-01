import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { setReferralParams } from "@/lib/merchants";

const schema = z.object({ websiteId: z.string().uuid(), params: z.string().max(300) });
export const PUT = handle(async (req) => {
  const { user, merchant } = await merchantContext();
  const b = await parseBody(req, schema);
  await setReferralParams(merchant.id, b.websiteId, b.params, user);
  return json({ ok: true, message: "Referral parameters saved" });
});
