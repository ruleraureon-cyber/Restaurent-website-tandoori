import Link from "next/link";
import { q } from "@/lib/db";
import { ActionButton } from "@/components/JsonForm";

export default async function Reports() {
  const rows = await q<any>(`SELECT r.*, m.business_name, m.id AS mid, p.title FROM listing_reports r LEFT JOIN merchants m ON m.id = coalesce(r.merchant_id, (SELECT merchant_id FROM products WHERE id=r.product_id))
                               LEFT JOIN products p ON p.id=r.product_id ORDER BY (r.status IN ('open','reviewing')) DESC, r.created_at DESC LIMIT 100`);
  return (
    <div className="card overflow-x-auto"><table className="table">
      <thead><tr><th>When</th><th>Listing</th><th>Reason</th><th>Status</th><th /></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}><td className="text-xs">{new Date(r.created_at).toLocaleString()}</td>
          <td>{r.mid ? <Link className="btn-link" href={`/admin/merchants/${r.mid}`}>{r.business_name}</Link> : "—"}{r.title && <div className="text-xs text-muted">{r.title}</div>}</td>
          <td>{r.reason}{r.details && <div className="max-w-sm text-xs text-muted">{r.details}</div>}</td><td><span className="badge badge-neutral">{r.status}</span></td>
          <td className="flex gap-1">{["reviewing", "actioned", "dismissed"].filter((s) => s !== r.status).map((s) => <ActionButton key={s} action={`/api/admin/reports/${r.id}`} method="PATCH" body={{ status: s }} label={s} />)}</td></tr>))}
        {!rows.length && <tr><td colSpan={5} className="text-muted">No reports.</td></tr>}</tbody>
    </table></div>
  );
}
