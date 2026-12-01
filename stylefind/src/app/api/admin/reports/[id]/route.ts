import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { resolveReport } from "@/lib/admin";

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const b = await parseBody(req, z.object({ status: z.enum(["reviewing", "actioned", "dismissed"]) }));
  await resolveReport(admin, (await ctx.params).id, b.status);
  return json({ ok: true, message: `Report ${b.status}` });
});
