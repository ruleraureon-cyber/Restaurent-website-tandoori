import { tx } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ActionButton } from "@/components/JsonForm";

export default async function SyncMonitor() {
  const admin = await requireAdmin();
  const { runs, integrations } = await tx({ userId: admin.id, role: admin.role }, async (c) => ({
    runs: (await c.query(`SELECT r.*, m.business_name, i.kind FROM sync_runs r JOIN merchants m ON m.id=r.merchant_id JOIN merchant_integrations i ON i.id=r.integration_id ORDER BY r.started_at DESC LIMIT 60`)).rows,
    integrations: (await c.query(`SELECT i.id, i.kind, i.status, i.next_sync_at, i.last_synced_at, i.consecutive_failures, m.business_name FROM merchant_integrations i JOIN merchants m ON m.id=i.merchant_id ORDER BY i.consecutive_failures DESC, i.next_sync_at`)).rows,
  }));
  const failed24 = runs.filter((r: any) => r.status === "failed" && Date.now() - new Date(r.started_at).getTime() < 864e5).length;
  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted">{integrations.length} integrations · {failed24} failed runs in the last 24 h · worker: <code>npm run worker:sync</code> or <code>/api/cron/sync</code></p>
      <section className="card overflow-x-auto"><table className="table">
        <thead><tr><th>Merchant</th><th>Source</th><th>Status</th><th>Last sync</th><th>Next</th><th /></tr></thead>
        <tbody>{integrations.map((i: any) => (
          <tr key={i.id}><td>{i.business_name}</td><td>{i.kind}</td><td><span className={`badge ${i.status === "active" ? "badge-moss" : i.status === "error" ? "badge-danger" : "badge-neutral"}`}>{i.status}</span>{i.consecutive_failures > 0 && <span className="ml-1 text-xs text-danger">{i.consecutive_failures}×</span>}</td>
            <td className="text-xs">{i.last_synced_at ? new Date(i.last_synced_at).toLocaleString() : "never"}</td><td className="text-xs">{new Date(i.next_sync_at).toLocaleString()}</td>
            <td><ActionButton action={`/api/admin/integrations/${i.id}/sync`} label="Run" /></td></tr>))}</tbody>
      </table></section>
      <section className="card overflow-x-auto"><h2 className="p-4 font-semibold">Recent runs</h2><table className="table">
        <thead><tr><th>When</th><th>Merchant</th><th>Trigger</th><th>Result</th><th>Counts</th></tr></thead>
        <tbody>{runs.map((r: any) => (
          <tr key={r.id}><td className="text-xs">{new Date(r.started_at).toLocaleString()}</td><td>{r.business_name} <span className="text-xs text-muted">{r.kind}</span></td><td className="text-xs">{r.trigger}</td>
            <td><span className={`badge ${r.status === "succeeded" ? "badge-moss" : r.status === "failed" ? "badge-danger" : "badge-amber"}`}>{r.status}</span>{r.error && <div className="max-w-xs text-xs text-danger">{r.error}</div>}</td>
            <td className="text-xs">{r.fetched} fetched · +{r.created} ~{r.updated} −{r.deleted}{r.skipped ? ` · ${r.skipped} skipped` : ""}</td></tr>))}</tbody>
      </table></section>
    </div>
  );
}
