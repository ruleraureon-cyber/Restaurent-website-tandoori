import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { deleteIntegration, setIntegrationStatus } from "@/lib/merchants";

type C = { params: Promise<{ id: string }> };
export const PATCH = handle(async (req, ctx: C) => {
  const { user, merchant } = await merchantContext();
  const b = await parseBody(req, z.object({ status: z.enum(["active", "paused"]) }));
  await setIntegrationStatus(merchant.id, (await ctx.params).id, b.status, user);
  return json({ ok: true, message: b.status === "active" ? "Resumed" : "Paused" });
});
export const DELETE = handle(async (req, ctx: C) => {
  const { user, merchant } = await merchantContext();
  const b = await parseBody(req, z.object({ removeProducts: z.boolean().default(true) })).catch(() => ({ removeProducts: true }));
  await deleteIntegration(merchant.id, (await ctx.params).id, user, b.removeProducts);
  return json({ ok: true });
});
