import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { verifyWebsiteManually } from "@/lib/admin";

export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const b = await parseBody(req, z.object({ websiteId: z.string().uuid(), note: z.string().trim().min(5, "Record how ownership was confirmed").max(500) }));
  await verifyWebsiteManually(admin, (await ctx.params).id, b.websiteId, b.note);
  return json({ ok: true, message: "Website marked as verified" });
});
