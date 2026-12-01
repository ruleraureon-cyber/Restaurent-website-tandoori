import Link from "next/link";
import { q } from "@/lib/db";

export default async function Merchants({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = ["pending", "approved", "rejected", "suspended"].includes(sp.status ?? "") ? sp.status! : null;
  const rows = await q<any>(
    `SELECT m.id, m.business_name, m.slug, m.status, m.merchant_type, m.country, m.plan, m.is_demo, m.created_at,
            (SELECT domain FROM merchant_websites w WHERE w.merchant_id=m.id ORDER BY is_primary DESC LIMIT 1) AS domain,
            EXISTS (SELECT 1 FROM merchant_websites w WHERE w.merchant_id=m.id AND w.verified_at IS NOT NULL) AS verified,
            (SELECT count(*) FROM products p WHERE p.merchant_id=m.id)::int AS products
       FROM merchants m WHERE ($1::text IS NULL OR m.status=$1) AND ($2::text IS NULL OR m.business_name ILIKE '%'||$2||'%')
      ORDER BY (m.status='pending') DESC, m.created_at DESC LIMIT 200`, [status, sp.q?.slice(0, 60) || null]);
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 p-4">
        {[null, "pending", "approved", "suspended", "rejected"].map((s) => <Link key={s ?? "all"} href={s ? `/admin/merchants?status=${s}` : "/admin/merchants"} className={`chip capitalize ${status === s ? "chip-active" : ""}`}>{s ?? "All"}</Link>)}
        <form className="ml-auto"><input name="q" defaultValue={sp.q} placeholder="Search name" className="input h-9 w-48" /></form>
      </div>
      <div className="overflow-x-auto"><table className="table">
        <thead><tr><th>Merchant</th><th>Status</th><th>Website</th><th>Type</th><th>Products</th><th>Applied</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>
            <td><Link href={`/admin/merchants/${r.id}`} className="font-semibold hover:underline">{r.business_name}</Link>{r.is_demo && <span className="badge badge-amber ml-2">demo</span>}<div className="text-xs text-muted">{r.country} · {r.plan}</div></td>
            <td><span className={`badge capitalize ${r.status === "approved" ? "badge-moss" : r.status === "pending" ? "badge-amber" : "badge-danger"}`}>{r.status}</span></td>
            <td className="text-xs">{r.domain} {r.verified ? <span className="text-moss">✓ verified</span> : <span className="text-amber">unverified</span>}</td>
            <td className="text-xs capitalize">{r.merchant_type}</td><td>{r.products}</td><td className="text-xs text-muted">{new Date(r.created_at).toLocaleDateString()}</td>
          </tr>))}</tbody>
      </table></div>
    </div>
  );
}
