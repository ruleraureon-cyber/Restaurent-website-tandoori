import { z } from "zod";
import { handle, json, parseBody, HttpError } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { createCheckout, stripeEnabled } from "@/lib/stripe";

export const POST = handle(async (req) => {
  const { user, merchant } = await merchantContext();
  const b = await parseBody(req, z.object({ plan: z.enum(["standard", "premium"]) }));
  if (!stripeEnabled()) throw new HttpError(503, "Billing isn't switched on for this environment yet (Stripe keys are not configured). No payment was taken.");
  if (merchant.status !== "approved") throw new HttpError(400, "Paid plans become available once your listing is approved.");
  const url = await createCheckout(merchant.id, b.plan, merchant.country === "GB" ? "GBP" : "USD", user.email);
  return json({ ok: true, url });
});
