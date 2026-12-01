import { handle, json, limit, parseBody } from "@/lib/api";
import { registerMerchantSchema } from "@/lib/validation";
import { registerMerchant } from "@/lib/merchants";
import { startSession } from "@/lib/auth";

export const POST = handle(async (req) => {
  limit(req, "merchant-register", 5, 60 * 60_000);
  const input = await parseBody(req, registerMerchantSchema);
  const r = await registerMerchant(input);
  await startSession(r.userId);
  return json({ ok: true, merchantId: r.merchantId, next: "/merchant/website" }, 201);
});
