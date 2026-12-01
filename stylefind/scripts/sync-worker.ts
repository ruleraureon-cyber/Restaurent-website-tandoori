/*
 * Background catalogue synchronisation worker. Run as a long-lived process (Railway/Render/Fly worker,
 * a container, or systemd), or once per invocation from a scheduler with --once (e.g. GitHub Actions cron,
 * Vercel Cron hitting /api/cron/sync). Multiple workers are safe (rows are claimed with SKIP LOCKED).
 */
import { pool } from "../src/lib/db";
import { runDueSyncs } from "../src/lib/integrations/sync";

const once = process.argv.includes("--once");
async function tick() {
  const results = await runDueSyncs(20);
  for (const r of results) console.log(new Date().toISOString(), r.status, `fetched=${r.fetched} +${r.created} ~${r.updated} -${r.deleted}`, r.error ?? "");
}
(async () => {
  if (once) { await tick(); await pool().end(); return; }
  console.log("sync worker started");
  for (;;) {
    await tick().catch((e) => console.error("tick failed", e));
    await new Promise((r) => setTimeout(r, 60_000));
  }
})();
