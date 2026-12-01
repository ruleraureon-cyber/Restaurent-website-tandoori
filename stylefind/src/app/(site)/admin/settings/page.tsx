import { q } from "@/lib/db";
import { ActionButton, JsonForm } from "@/components/JsonForm";
import { formatMoney } from "@/lib/money";

export default async function Settings() {
  const [cats, countries, plans] = await Promise.all([q<any>("SELECT * FROM categories ORDER BY sort_order"), q<any>("SELECT * FROM countries"), q<any>("SELECT * FROM plans ORDER BY currency, monthly_minor")]);
  return (
    <div className="grid gap-6">
      <section className="card p-5"><h2 className="font-semibold">Countries</h2><ul className="mt-3 grid gap-2">{countries.map((c) => <li key={c.code} className="flex items-center gap-3 text-sm"><span className="w-40">{c.name} ({c.currency})</span><span className={`badge ${c.enabled ? "badge-moss" : "badge-neutral"}`}>{c.enabled ? "enabled" : "disabled"}</span><ActionButton action="/api/admin/settings" method="PATCH" body={{ type: "country", code: c.code, enabled: !c.enabled }} label={c.enabled ? "Disable" : "Enable"} /></li>)}</ul></section>
      <section className="card p-5"><h2 className="font-semibold">Categories</h2><ul className="mt-3 grid gap-2 sm:grid-cols-2">{cats.map((c) => <li key={c.slug} className="flex items-center gap-3 text-sm"><span className="flex-1">{c.name}</span><ActionButton action="/api/admin/settings" method="PATCH" body={{ type: "category", slug: c.slug, enabled: !c.enabled }} label={c.enabled ? "Hide" : "Show"} /></li>)}</ul></section>
      <section className="card p-5"><h2 className="font-semibold">Plan pricing</h2><p className="text-xs text-muted">Changing a price affects new subscriptions. Set a Stripe Price ID to bill an existing Stripe price instead of inline pricing.</p>
        <div className="mt-3 grid gap-3">{plans.filter((p) => p.code !== "free").map((p) => (
          <JsonForm key={p.code + p.currency} action="/api/admin/settings" method="PATCH" extra={{ type: "plan", code: p.code, currency: p.currency }} submitLabel="Save" submitClass="btn btn-ghost btn-sm" success="Saved" className="flex flex-wrap items-end gap-2 text-sm">
            <span className="w-36 capitalize">{p.code} · {p.currency}<br /><span className="text-xs text-muted">now {formatMoney(p.monthly_minor, p.currency)}</span></span>
            <label className="field"><span className="label">Monthly ({p.currency === "GBP" ? "£" : "$"})</span><input name="monthlyMinor" data-type="money" type="number" step="0.01" defaultValue={p.monthly_minor / 100} className="input h-9 w-28" /></label>
            <label className="field"><span className="label">Stripe Price ID</span><input name="stripePriceId" defaultValue={p.stripe_price_id ?? ""} className="input h-9 w-56" placeholder="price_..." /></label>
          </JsonForm>))}</div></section>
    </div>
  );
}
