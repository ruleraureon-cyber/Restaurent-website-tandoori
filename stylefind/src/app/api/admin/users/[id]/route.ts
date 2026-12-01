import { z } from "zod";
import { handle, json, parseBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { setUserRole } from "@/lib/admin";

export const PATCH = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const b = await parseBody(req, z.object({ role: z.enum(["customer", "merchant", "admin"]), status: z.enum(["active", "suspended"]) }));
  await setUserRole(admin, (await ctx.params).id, b.role, b.status);
  return json({ ok: true, message: "User updated" });
});
