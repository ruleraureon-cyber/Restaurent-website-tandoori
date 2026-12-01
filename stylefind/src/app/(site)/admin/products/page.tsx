import { q } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { ActionButton } from "@/components/JsonForm";

export default async function Listings({ searchParams }: { searchParams: Promise<{ q?: string; hidden?: string }> }) {
  const sp = await searchParams;
  const rows = await q<any>(
    `SELECT p.id, p.title, p.price_minor, p.currency, p.visibility, p.moderation_note, p.image_url, p.product_url, m.business_name
       FROM products p JOIN merchants m ON m.id=p.merchant_id
      WHERE ($1::text IS NULL OR p.title ILIKE '%'||$1||'%' OR m.business_name ILIKE '%'||$1||'%') AND ($2::bool IS FALSE OR p.visibility <> 'visible')
      ORDER BY p.updated_at DESC LIMIT 100`, [sp.q?.slice(0, 80) || null, sp.hidden === "1"]);
  return (
    <div className="card overflow-hidden">
      <form className="flex flex-wrap gap-2 p-4"><input name="q" defaultValue={sp.q} placeholder="Search products or merchants" className="input h-9 max-w-xs" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="hidden" value="1" defaultChecked={sp.hidden === "1"} className="check" />Hidden only</label><button className="btn btn-ghost btn-sm">Filter</button></form>
      <div className="overflow-x-auto"><table className="table">
        <thead><tr><th>Product</th><th>Merchant</th><th>Price</th><th>Visibility</th><th /></tr></thead>
        <tbody>{rows.map((p) => (
          <tr key={p.id}>
            <td className="flex min-w-64 items-center gap-2">{p.image_url && <img src={p.image_url} alt="" className="size-9 rounded object-cover" />}<a href={p.product_url} target="_blank" rel="noopener" className="hover:underline">{p.title}</a></td>
            <td className="text-xs">{p.business_name}</td><td>{formatMoney(p.price_minor, p.currency)}</td>
            <td className="text-xs">{p.visibility}{p.moderation_note ? ` · ${p.moderation_note}` : ""}</td>
            <td>{p.visibility === "hidden_by_admin" ? <ActionButton action={`/api/admin/products/${p.id}`} method="PATCH" body={{ hide: false }} label="Restore" /> : <ActionButton action={`/api/admin/products/${p.id}`} method="PATCH" body={{ hide: true, note: "Hidden by moderator" }} label="Hide" className="btn btn-danger btn-sm" confirm="Hide this listing from search?" />}</td>
          </tr>))}</tbody>
      </table></div>
    </div>
  );
}
