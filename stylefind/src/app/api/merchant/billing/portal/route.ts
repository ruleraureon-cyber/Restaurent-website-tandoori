import { handle, json, HttpError } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { createPortal, stripeEnabled } from "@/lib/stripe";

export const POST = handle(async () => {
  const { merchant } = await merchantContext();
  if (!stripeEnabled()) throw new HttpError(503, "Billing isn't configured on this environment.");
  return json({ ok: true, url: await createPortal(merchant.id) });
});
