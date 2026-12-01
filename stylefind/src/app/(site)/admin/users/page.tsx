import { q } from "@/lib/db";
import { JsonForm } from "@/components/JsonForm";

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const rows = await q<any>(`SELECT id, email, role, status, created_at, (SELECT max(created_at) FROM sessions s WHERE s.user_id=u.id) AS last_login FROM users u
                              WHERE ($1::text IS NULL OR email ILIKE '%'||$1||'%') ORDER BY created_at DESC LIMIT 100`, [sp.q?.slice(0, 80) || null]);
  return (
    <div className="card overflow-x-auto">
      <form className="p-4"><input name="q" defaultValue={sp.q} placeholder="Search email" className="input h-9 max-w-xs" /></form>
      <table className="table"><thead><tr><th>Email</th><th>Joined</th><th>Last sign-in</th><th>Role / status</th></tr></thead>
        <tbody>{rows.map((u) => (
          <tr key={u.id}><td>{u.email}</td><td className="text-xs">{new Date(u.created_at).toLocaleDateString()}</td><td className="text-xs">{u.last_login ? new Date(u.last_login).toLocaleString() : "—"}</td>
            <td>{u.role === "super_admin" ? <span className="badge badge-neutral">super_admin</span> : (
              <JsonForm action={`/api/admin/users/${u.id}`} method="PATCH" submitLabel="Save" submitClass="btn btn-ghost btn-sm" className="flex flex-wrap items-end gap-2" success="Saved">
                <select name="role" defaultValue={u.role} className="input h-9 w-auto"><option value="customer">customer</option><option value="merchant">merchant</option><option value="admin">admin</option></select>
                <select name="status" defaultValue={u.status} className="input h-9 w-auto"><option value="active">active</option><option value="suspended">suspended</option></select>
              </JsonForm>)}</td></tr>))}</tbody></table>
    </div>
  );
}
