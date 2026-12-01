import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { setMerchantStatus } from "@/lib/admin";

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const b = await parseBody(req, z.object({ status: z.enum(["approved", "rejected", "suspended", "pending"]), reason: z.string().trim().max(500).optional().nullable() }));
  await setMerchantStatus(admin, (await ctx.params).id, b.status, b.reason || null);
  return json({ ok: true, message: `Merchant ${b.status}` });
});
