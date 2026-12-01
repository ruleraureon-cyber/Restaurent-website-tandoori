import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { storeSchema } from "@/lib/validation";
import { addStore } from "@/lib/merchants";

export const POST = handle(async (req) => {
  const { user, merchant } = await merchantContext();
  const id = await addStore(merchant.id, user, await parseBody(req, storeSchema), merchant.country);
  return json({ ok: true, id, message: "Store added" }, 201);
});
