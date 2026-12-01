import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { moderateProduct } from "@/lib/admin";

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const b = await parseBody(req, z.object({ hide: z.boolean(), note: z.string().trim().max(500).optional().nullable() }));
  await moderateProduct(admin, (await ctx.params).id, b.hide, b.note ?? null);
  return json({ ok: true, message: b.hide ? "Hidden" : "Restored" });
});
