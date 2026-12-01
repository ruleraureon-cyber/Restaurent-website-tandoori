import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { setProductVisibility } from "@/lib/merchants";
import { reindexMerchant } from "@/lib/search/meili";

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { user, merchant } = await merchantContext();
  const b = await parseBody(req, z.object({ visible: z.boolean() }));
  await setProductVisibility(merchant.id, (await ctx.params).id, b.visible, user);
  await reindexMerchant(merchant.id).catch(() => {});
  return json({ ok: true, message: b.visible ? "Shown in search" : "Hidden from search" });
});
