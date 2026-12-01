import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { deliverySchema } from "@/lib/validation";
import { upsertDelivery } from "@/lib/merchants";

export const POST = handle(async (req) => {
  const { user, merchant } = await merchantContext();
  const id = await upsertDelivery(merchant.id, user, await parseBody(req, deliverySchema));
  return json({ ok: true, id, message: "Delivery option confirmed" }, 201);
});
