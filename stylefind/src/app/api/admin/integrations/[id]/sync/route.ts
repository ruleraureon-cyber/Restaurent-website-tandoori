import { handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { runSync } from "@/lib/integrations/sync";
import { audit } from "@/lib/audit";

export const POST = handle(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireAdmin();
  const id = (await ctx.params).id;
  const r = await runSync(id, "manual");
  await audit({ id: admin.id, role: admin.role }, "integration.sync", "integration", id, { status: r.status });
  return json(r.status === "failed" ? { error: r.error } : { ok: true, message: `Sync ${r.status}: +${r.created} ~${r.updated} -${r.deleted}` }, r.status === "failed" ? 502 : 200);
});
