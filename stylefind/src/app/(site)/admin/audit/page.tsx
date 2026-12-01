import { q } from "@/lib/db";

export default async function Audit({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  const sp = await searchParams;
  const rows = await q<any>(`SELECT a.*, u.email FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id WHERE ($1::text IS NULL OR a.action ILIKE $1||'%') ORDER BY a.created_at DESC LIMIT 200`, [sp.action?.slice(0, 40) || null]);
  return (
    <div className="card overflow-x-auto">
      <form className="p-4"><input name="action" defaultValue={sp.action} placeholder="Filter by action prefix, e.g. merchant." className="input h-9 max-w-xs" /></form>
      <table className="table"><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap text-xs">{new Date(r.created_at).toLocaleString()}</td><td className="text-xs">{r.email ?? r.actor_role}</td><td className="text-xs font-medium">{r.action}</td>
          <td className="text-xs">{r.target_type} {r.target_id?.slice(0, 8)}</td><td className="max-w-sm truncate text-xs text-muted">{JSON.stringify(r.details)}</td></tr>)}</tbody></table>
    </div>
  );
}
