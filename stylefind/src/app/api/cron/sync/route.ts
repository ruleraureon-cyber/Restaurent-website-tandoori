/* Scheduler entry point (Vercel Cron / external cron): runs due catalogue syncs. Requires CRON_SECRET. */
import { timingSafeEqualStr } from "@/lib/crypto";
import { runDueSyncs } from "@/lib/integrations/sync";

export const maxDuration = 300;
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || !timingSafeEqualStr(auth, `Bearer ${secret}`)) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const results = await runDueSyncs(10);
  return Response.json({ ran: results.length, results: results.map((r) => ({ status: r.status, fetched: r.fetched, error: r.error })) });
}
