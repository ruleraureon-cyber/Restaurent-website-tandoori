import { notFound } from "next/navigation";
import Link from "next/link";
import { one, q, qSystem } from "@/lib/db";
import { ActionButton, JsonForm } from "@/components/JsonForm";

export default async function MerchantDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const m = await one<any>("SELECT * FROM merchants WHERE id=$1", [id]);
  if (!m) notFound();
  const [sites, stores, members, integrations, delivery, audits, reports] = await Promise.all([
    q<any>("SELECT * FROM merchant_websites WHERE merchant_id=$1", [id]),
    q<any>("SELECT name, city, postal_code, geocode_source FROM store_locations WHERE merchant_id=$1", [id]),
    q<any>("SELECT u.email, u.display_name, mm.role, u.status FROM merchant_members mm JOIN users u ON u.id=mm.user_id WHERE mm.merchant_id=$1", [id]),
    qSystem<any>("SELECT i.id, i.kind, i.feed_url, i.status, i.consecutive_failures, i.last_synced_at FROM merchant_integrations i WHERE merchant_id=$1", [id]),
    q<any>("SELECT kind, country, min_days, max_days, verified FROM delivery_options WHERE merchant_id=$1", [id]),
    q<any>("SELECT action, actor_role, created_at, details FROM audit_logs WHERE target_type='merchant' AND target_id=$1 ORDER BY created_at DESC LIMIT 20", [id]),
    q<any>("SELECT reason, details, status, created_at FROM listing_reports WHERE merchant_id=$1 ORDER BY created_at DESC LIMIT 10", [id]),
  ]);
  const verified = sites.some((s) => s.verified_at);
  return (
    <div className="grid gap-6">
      <Link href="/admin/merchants" className="btn-link text-sm">← All merchants</Link>
      <section className="card p-6">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-2xl font-semibold">{m.business_name}</h2><span className="badge badge-neutral capitalize">{m.status}</span>{m.is_demo && <span className="badge badge-amber">Demo</span>}</div>
        <p className="mt-1 text-sm text-muted">{m.business_email} · {m.business_type} · {m.merchant_type} · {m.country} · plan {m.plan}</p>
        <p className="mt-3 text-sm">{m.description || <em className="text-muted">No description</em>}</p>
        {m.status_reason && <p className="mt-2 text-sm text-danger">Reason on file: {m.status_reason}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {m.status !== "approved" && <ActionButton action={`/api/admin/merchants/${id}`} method="PATCH" body={{ status: "approved" }} label={verified ? "Approve" : "Approve (needs verified website)"} className="btn btn-primary btn-sm" />}
        </div>
        <JsonForm action={`/api/admin/merchants/${id}`} method="PATCH" submitLabel="Apply decision" submitClass="btn btn-danger btn-sm" className="mt-4 grid max-w-lg gap-2">
          <div className="flex gap-2">
            <select name="status" className="input h-9 w-auto" defaultValue={m.status === "approved" ? "suspended" : "rejected"}><option value="rejected">Reject</option><option value="suspended">Suspend</option><option value="pending">Return to pending</option></select>
            <input name="reason" className="input h-9" placeholder="Reason shown to the merchant" />
          </div>
        </JsonForm>
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5"><h3 className="font-semibold">Websites</h3>
          {sites.map((s) => (
            <div key={s.id} className="mt-3 text-sm">
              <p><a className="btn-link" href={s.url} target="_blank" rel="noopener">{s.domain}</a> {s.verified_at ? <span className="badge badge-moss">verified ({s.verification_method})</span> : <span className="badge badge-amber">unverified</span>}</p>
              {s.last_check_error && <p className="text-xs text-danger">{s.last_check_error}</p>}
              {!s.verified_at && <JsonForm action={`/api/admin/merchants/${id}/verify`} extra={{ websiteId: s.id }} submitLabel="Mark verified manually" submitClass="btn btn-ghost btn-sm" className="mt-2"><input name="note" className="input h-9" placeholder="How was ownership confirmed? (recorded in audit log)" /></JsonForm>}
            </div>))}
        </section>
        <section className="card p-5"><h3 className="font-semibold">Accounts</h3><ul className="mt-2 text-sm">{members.map((u) => <li key={u.email}>{u.email} · {u.role} · {u.status}</li>)}</ul>
          <h3 className="mt-4 font-semibold">Stores</h3><ul className="mt-2 text-sm">{stores.map((s, i) => <li key={i}>{s.name}, {s.city} {s.postal_code} <span className="text-xs text-muted">({s.geocode_source})</span></li>)}{!stores.length && <li className="text-muted">None</li>}</ul>
          <h3 className="mt-4 font-semibold">Delivery</h3><ul className="mt-2 text-sm">{delivery.map((d, i) => <li key={i}>{d.kind} → {d.country} {d.max_days != null ? `(${d.min_days ?? "?"}–${d.max_days} days)` : ""} {d.verified ? "" : <span className="text-amber">unconfirmed</span>}</li>)}</ul></section>
        <section className="card p-5"><h3 className="font-semibold">Integrations</h3>
          {integrations.map((i) => <div key={i.id} className="mt-2 text-sm"><p>{i.kind} · {i.status} · failures {i.consecutive_failures}</p><p className="truncate text-xs text-muted">{i.feed_url}</p><ActionButton action={`/api/admin/integrations/${i.id}/sync`} label="Run sync" /></div>)}
          {!integrations.length && <p className="text-sm text-muted">None</p>}</section>
        <section className="card p-5"><h3 className="font-semibold">Reports</h3>{reports.map((r, i) => <p key={i} className="mt-2 text-sm">{r.reason} · {r.status} <span className="text-xs text-muted">{r.details}</span></p>)}{!reports.length && <p className="text-sm text-muted">None</p>}</section>
      </div>
      <section className="card p-5"><h3 className="font-semibold">History</h3><ul className="mt-2 grid gap-1 text-xs">{audits.map((a, i) => <li key={i}><span className="text-muted">{new Date(a.created_at).toLocaleString()}</span> · {a.actor_role} · {a.action} {a.details?.reason ? `· ${a.details.reason}` : ""}</li>)}</ul></section>
    </div>
  );
}
