import { handle, json, parseBody } from "@/lib/api";
import { merchantContext } from "@/lib/merchant-context";
import { integrationSchema } from "@/lib/validation";
import { addIntegration } from "@/lib/merchants";
import { runSync } from "@/lib/integrations/sync";

export const POST = handle(async (req) => {
  const { user, merchant } = await merchantContext();
  const id = await addIntegration(merchant.id, user, await parseBody(req, integrationSchema));
  const r = await runSync(id, "manual");
  return json({ ok: true, id, sync: r, message: r.status === "failed" ? `Connected, but the first sync failed: ${r.error}` : `Connected. First sync: ${r.created} added, ${r.updated} updated${r.skipped ? `, ${r.skipped} skipped` : ""}.` }, 201);
});
