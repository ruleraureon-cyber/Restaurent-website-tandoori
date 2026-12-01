import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { storeSchema } from "@/lib/validation";
import { deleteStore, updateStore } from "@/lib/merchants";

type C = { params: Promise<{ id: string }> };
export const PUT = handle(async (req, ctx: C) => {
  const { user, merchant } = await merchantContext();
  await updateStore(merchant.id, (await ctx.params).id, user, await parseBody(req, storeSchema));
  return json({ ok: true, message: "Store updated" });
});
export const DELETE = handle(async (_req, ctx: C) => {
  const { user, merchant } = await merchantContext();
  await deleteStore(merchant.id, (await ctx.params).id, user);
  return json({ ok: true });
});
