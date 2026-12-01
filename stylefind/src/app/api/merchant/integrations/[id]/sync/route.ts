import { handle, json, limit, HttpError } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { oneSystem } from "@/lib/db";
import { runSync } from "@/lib/integrations/sync";

export const POST = handle(async (req, ctx: { params: Promise<{ id: string }> }) => {
  limit(req, "manual-sync", 6, 60 * 60_000);
  const { merchant } = await merchantContext();
  const id = (await ctx.params).id;
  if (!(await oneSystem("SELECT 1 FROM merchant_integrations WHERE id=$1 AND merchant_id=$2", [id, merchant.id]))) throw new HttpError(404, "Integration not found");
  const r = await runSync(id, "manual");
  return json(r.status === "failed" ? { error: `Sync failed: ${r.error}`, sync: r } : { ok: true, sync: r, message: `Sync ${r.status}: ${r.fetched} fetched, ${r.created} added, ${r.updated} updated, ${r.deleted} removed${r.skipped ? `, ${r.skipped} skipped` : ""}.` }, r.status === "failed" ? 502 : 200);
});
