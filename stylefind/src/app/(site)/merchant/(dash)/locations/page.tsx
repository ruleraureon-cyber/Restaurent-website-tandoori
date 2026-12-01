import { loadMerchantPage } from "@/lib/merchant-page";
import { formatMoney } from "@/lib/money";
import { ActionButton, JsonForm } from "@/components/JsonForm";
import { HoursEditor } from "@/components/HoursEditor";
import { deliveryText } from "@/components/Results";

export const metadata = { title: "Stores & delivery" };
const KIND: Record<string, string> = { local_delivery: "Local delivery", national_shipping: "National delivery", international_shipping: "International shipping", store_collection: "Store collection" };

function StoreFields({ s, country }: { s?: any; country: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="field sm:col-span-2"><span className="label">Store name</span><input name="name" defaultValue={s?.name} className="input" required /></label>
      <label className="field"><span className="label">Address line 1</span><input name="addressLine1" defaultValue={s?.address_line1} className="input" required /></label>
      <label className="field"><span className="label">Address line 2</span><input name="addressLine2" defaultValue={s?.address_line2 ?? ""} className="input" /></label>
      <label className="field"><span className="label">City</span><input name="city" defaultValue={s?.city} className="input" required /></label>
      <label className="field"><span className="label">{country === "GB" ? "County" : "State"}</span><input name="region" defaultValue={s?.region ?? ""} className="input" /></label>
      <label className="field"><span className="label">{country === "GB" ? "Postcode" : "ZIP code"}</span><input name="postalCode" defaultValue={s?.postal_code} className="input" required /></label>
      <label className="field"><span className="label">Phone</span><input name="phone" type="tel" defaultValue={s?.phone ?? ""} className="input" /></label>
      <div className="sm:col-span-2"><HoursEditor initial={s?.opening_hours ?? {}} /></div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="offersCollection" defaultChecked={s?.offers_collection} className="check" /> Customers can collect orders here</label>
    </div>
  );
}

export default async function Locations() {
  const d = await loadMerchantPage();
  const country = d.merchant.country;
  const cur = country === "GB" ? "GBP" : "USD";
  return (
    <div className="grid gap-6">
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Shop locations</h2>
        {d.stores.length === 0 && <p className="mt-2 text-sm text-muted">{d.merchant.merchant_type === "online" ? "Online-only shops don't need a location." : "Add your shop so nearby shoppers can find it."}</p>}
        <div className="mt-4 grid gap-4">
          {d.stores.map((s: any) => (
            <details key={s.id} className="rounded-xl border border-line p-4">
              <summary className="cursor-pointer font-semibold">{s.name} <span className="font-normal text-muted">· {s.city} {s.postal_code}</span>
                <span className="ml-2 text-xs font-normal text-muted">({s.geocode_source === "manual" ? "pinned manually" : `located via ${s.geocode_source}`})</span></summary>
              <JsonForm action={`/api/merchant/stores/${s.id}`} method="PUT" success="Saved" className="mt-4"><StoreFields s={s} country={country} /></JsonForm>
              <div className="mt-3"><ActionButton action={`/api/merchant/stores/${s.id}`} method="DELETE" label="Remove store" className="btn btn-danger btn-sm" confirm="Remove this store?" /></div>
            </details>
          ))}
        </div>
        <details className="mt-4 rounded-xl border border-dashed border-line-strong p-4">
          <summary className="cursor-pointer font-semibold">Add a store</summary>
          <JsonForm action="/api/merchant/stores" success="Store added" resetOnSuccess className="mt-4"><StoreFields country={country} /></JsonForm>
        </details>
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold">Delivery & collection</h2>
        <p className="mt-1 text-sm text-muted">Shoppers only see options you&apos;ve confirmed here, exactly as you enter them. Keep them accurate. Search uses them for “available tomorrow” and fastest-delivery sorting.</p>
        <ul className="mt-4 grid gap-2">
          {d.delivery.map((o: any) => (
            <li key={o.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3 text-sm">
              <span className={`badge ${o.verified ? "badge-moss" : "badge-amber"}`}>{o.verified ? "Confirmed" : "Needs details"}</span>
              <span className="font-medium">{o.verified ? deliveryText({ kind: o.kind, minDays: o.min_days, maxDays: o.max_days, priceMinor: o.price_minor, freeOverMinor: o.free_over_minor, currency: o.currency, verified: true }, o.country) : KIND[o.kind]}</span>
              <span className="text-muted">to {o.country === "GB" ? "UK" : "USA"}{o.radius_km ? ` · within ${o.radius_km} km of your shop` : ""}</span>
              <span className="ml-auto"><ActionButton action={`/api/merchant/delivery/${o.id}`} method="DELETE" label="Remove" confirm="Remove this delivery option?" /></span>
            </li>
          ))}
        </ul>
        <details className="mt-4 rounded-xl border border-dashed border-line-strong p-4" open={d.delivery.length === 0}>
          <summary className="cursor-pointer font-semibold">Add or confirm a delivery option</summary>
          <JsonForm action="/api/merchant/delivery" success="Confirmed" resetOnSuccess className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="field"><span className="label">Type</span><select name="kind" className="input">{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label className="field"><span className="label">Delivers to</span><select name="country" defaultValue={country} className="input"><option value="GB">United Kingdom</option><option value="US">United States</option></select></label>
            <label className="field"><span className="label">Fastest (days)</span><input name="minDays" data-type="number" type="number" min={0} className="input" /></label>
            <label className="field"><span className="label">Slowest (days)</span><input name="maxDays" data-type="number" type="number" min={0} className="input" /><span className="hint">1 = next day. Leave blank for collection.</span></label>
            <label className="field"><span className="label">Price ({cur === "GBP" ? "£" : "$"})</span><input name="priceMinor" data-type="money" type="number" step="0.01" min={0} className="input" /></label>
            <label className="field"><span className="label">Free over ({cur === "GBP" ? "£" : "$"})</span><input name="freeOverMinor" data-type="money" type="number" step="0.01" min={0} className="input" /></label>
            <label className="field"><span className="label">Local radius (km)</span><input name="radiusKm" data-type="number" type="number" min={1} className="input" /><span className="hint">Local delivery only.</span></label>
            <label className="field"><span className="label">Notes</span><input name="notes" className="input" maxLength={300} placeholder="Order by 2pm for next-day" /></label>
            <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" name="confirm" className="check mt-0.5" required /> I confirm this is accurate and I&apos;ll keep it up to date.</label>
          </JsonForm>
        </details>
        {d.delivery.some((o: any) => o.price_minor != null) && <p className="mt-2 text-xs text-muted">Prices shown in {cur}. Example: {formatMoney(495, cur)}.</p>}
      </section>
    </div>
  );
}
