import { q } from "@/lib/db";
import { ActionButton, JsonForm } from "@/components/JsonForm";

export default async function Sponsored() {
  const [rows, merchants, cats] = await Promise.all([
    q<any>(`SELECT s.*, m.business_name FROM sponsored_placements s JOIN merchants m ON m.id=s.merchant_id ORDER BY s.created_at DESC`),
    q<any>(`SELECT id, business_name, country FROM merchants WHERE status='approved' ORDER BY business_name`),
    q<any>(`SELECT slug, name FROM categories ORDER BY sort_order`),
  ]);
  const today = new Date().toISOString().slice(0, 10), month = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted">Sponsored retailers are shown above organic results with a “Sponsored” label, at most one per search, and only when they also have products matching the search.</p>
      <section className="card overflow-x-auto"><table className="table">
        <thead><tr><th>Merchant</th><th>Country</th><th>Targeting</th><th>Dates</th><th>Status</th><th /></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.business_name}</td><td>{r.country}</td><td className="text-xs">{[...r.category_slugs, ...r.keywords].join(", ") || "any query"}</td>
          <td className="text-xs">{new Date(r.starts_at).toLocaleDateString()} – {new Date(r.ends_at).toLocaleDateString()}</td><td><span className="badge badge-sponsor">{r.status}</span></td>
          <td>{r.status === "active" ? <ActionButton action={`/api/admin/sponsored/${r.id}`} method="PATCH" body={{ status: "paused" }} label="Pause" /> : <ActionButton action={`/api/admin/sponsored/${r.id}`} method="PATCH" body={{ status: "active" }} label="Activate" />}</td></tr>)}
          {!rows.length && <tr><td colSpan={6} className="text-muted">No placements.</td></tr>}</tbody></table></section>
      <section className="card p-5"><h2 className="font-semibold">New placement</h2>
        <JsonForm action="/api/admin/sponsored" submitLabel="Create" success="Created" className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="field"><span className="label">Merchant</span><select name="merchantId" className="input" required>{merchants.map((m) => <option key={m.id} value={m.id}>{m.business_name} ({m.country})</option>)}</select></label>
          <label className="field"><span className="label">Country</span><select name="country" className="input"><option value="GB">UK</option><option value="US">USA</option></select></label>
          <label className="field"><span className="label">Starts</span><input type="date" name="startsAt" defaultValue={today} className="input" required /></label>
          <label className="field"><span className="label">Ends</span><input type="date" name="endsAt" defaultValue={month} className="input" required /></label>
          <label className="field"><span className="label">Keywords (comma separated)</span><input name="keywords" data-type="list" className="input" placeholder="trainers, sneakers" /></label>
          <label className="field"><span className="label">Budget (minor units)</span><input name="budgetMinor" data-type="number" type="number" defaultValue={0} className="input" /></label>
          <fieldset className="sm:col-span-2"><legend className="label mb-2">Categories (none = any)</legend><div className="flex flex-wrap gap-2">{cats.map((c) => <label key={c.slug} className="chip cursor-pointer has-[:checked]:bg-ink has-[:checked]:text-paper"><input type="checkbox" name="categories[]" value={c.slug} className="sr-only" />{c.name}</label>)}</div></fieldset>
        </JsonForm></section>
    </div>
  );
}
