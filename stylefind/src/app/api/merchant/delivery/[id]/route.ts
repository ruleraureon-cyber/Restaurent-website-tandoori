import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { deliverySchema } from "@/lib/validation";
import { deleteDelivery, upsertDelivery } from "@/lib/merchants";

type C = { params: Promise<{ id: string }> };
export const PUT = handle(async (req, ctx: C) => {
  const { user, merchant } = await merchantContext();
  await upsertDelivery(merchant.id, user, await parseBody(req, deliverySchema), (await ctx.params).id);
  return json({ ok: true, message: "Delivery option confirmed" });
});
export const DELETE = handle(async (_req, ctx: C) => {
  const { user, merchant } = await merchantContext();
  await deleteDelivery(merchant.id, (await ctx.params).id, user);
  return json({ ok: true });
});
