"use client";
import { useState } from "react";
import Link from "next/link";
import { JsonForm } from "@/components/JsonForm";

export function RegisterForm({ defaultCountry, categories }: { defaultCountry: "GB" | "US"; categories: { slug: string; name: string }[] }) {
  const [type, setType] = useState<"physical" | "online" | "hybrid">("hybrid");
  const [country, setCountry] = useState(defaultCountry);
  const sectionCls = "card grid gap-4 p-6";
  return (
    <JsonForm action="/api/merchant/register" redirect={(d) => d.next} submitLabel="Create merchant account" submitClass="btn btn-signal h-12 px-7" className="mt-8 grid gap-6">
      <section className={sectionCls}>
        <h2 className="text-lg font-semibold">Your login</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field"><label className="label" htmlFor="dn">Your name</label><input id="dn" name="displayName" className="input" required autoComplete="name" /></div>
          <div className="field"><label className="label" htmlFor="em">Login email</label><input id="em" name="email" type="email" className="input" required autoComplete="email" /></div>
          <div className="field sm:col-span-2"><label className="label" htmlFor="pw">Password</label><input id="pw" name="password" type="password" className="input" required minLength={10} autoComplete="new-password" /><span className="hint">10+ characters with letters and a number.</span></div>
        </div>
      </section>
      <section className={sectionCls}>
        <h2 className="text-lg font-semibold">Business</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field"><label className="label" htmlFor="bn">Business name</label><input id="bn" name="businessName" className="input" required /></div>
          <div className="field"><label className="label" htmlFor="be">Business email</label><input id="be" name="businessEmail" type="email" className="input" required /></div>
          <div className="field"><label className="label" htmlFor="web">Website</label><input id="web" name="websiteUrl" className="input" required placeholder="https://yourshop.com" inputMode="url" /><span className="hint">You&apos;ll verify ownership in the next step.</span></div>
          <div className="field"><label className="label" htmlFor="bt">Business type</label>
            <select id="bt" name="businessType" className="input" required defaultValue={country === "GB" ? "limited_company" : "llc"}>
              <option value="sole_trader">Sole trader / sole proprietor</option><option value="partnership">Partnership</option><option value="limited_company">Limited company</option>
              <option value="llc">LLC</option><option value="corporation">Corporation</option><option value="other">Other</option>
            </select></div>
          <div className="field"><label className="label" htmlFor="co">Country</label>
            <select id="co" name="country" className="input" value={country} onChange={(e) => setCountry(e.target.value as "GB")}><option value="GB">United Kingdom</option><option value="US">United States</option></select></div>
          <div className="field"><label className="label" htmlFor="pt">Price range</label>
            <select id="pt" name="priceTier" className="input" defaultValue="mid"><option value="budget">Affordable</option><option value="mid">Mid-range</option><option value="premium">Premium</option><option value="luxury">Luxury</option></select></div>
        </div>
        <fieldset><legend className="label mb-2">How do you sell?</legend>
          <div className="flex flex-wrap gap-2">
            {([["physical", "Physical shop (with a website)"], ["online", "Online only"], ["hybrid", "Both"]] as const).map(([v, l]) => (
              <label key={v} className={`chip cursor-pointer ${type === v ? "chip-active" : ""}`}><input type="radio" name="merchantType" value={v} checked={type === v} onChange={() => setType(v)} className="sr-only" />{l}</label>
            ))}
          </div>
        </fieldset>
        <fieldset><legend className="label mb-2">What do you sell?</legend>
          <div className="flex flex-wrap gap-2">{categories.map((c) => <label key={c.slug} className="chip cursor-pointer has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-paper"><input type="checkbox" name="categories[]" value={c.slug} className="sr-only" />{c.name}</label>)}</div>
        </fieldset>
        <div className="field"><label className="label" htmlFor="desc">Short description</label><textarea id="desc" name="description" className="input" maxLength={1000} placeholder="What makes your shop worth visiting?" /></div>
      </section>
      {type !== "online" && (
        <section className={sectionCls}>
          <h2 className="text-lg font-semibold">Shop address</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="field sm:col-span-2"><label className="label" htmlFor="a1">Address line 1</label><input id="a1" name="address.line1" className="input" required autoComplete="address-line1" /></div>
            <div className="field"><label className="label" htmlFor="a2">Address line 2</label><input id="a2" name="address.line2" className="input" data-type="optional" autoComplete="address-line2" /></div>
            <div className="field"><label className="label" htmlFor="ci">{country === "GB" ? "Town / city" : "City"}</label><input id="ci" name="address.city" className="input" required autoComplete="address-level2" /></div>
            <div className="field"><label className="label" htmlFor="rg">{country === "GB" ? "County (optional)" : "State"}</label><input id="rg" name="address.region" className="input" data-type="optional" required={country === "US"} autoComplete="address-level1" /></div>
            <div className="field"><label className="label" htmlFor="pc">{country === "GB" ? "Postcode" : "ZIP code"}</label><input id="pc" name="address.postalCode" className="input" required autoComplete="postal-code" /></div>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="offersCollection" className="check" /> Customers can collect orders from this shop</label>
        </section>
      )}
      <section className={sectionCls}>
        <h2 className="text-lg font-semibold">Delivery</h2>
        <p className="hint">Tick what you offer. You&apos;ll confirm timescales and prices in your dashboard; nothing is shown to shoppers until you confirm it.</p>
        <div className="flex flex-wrap gap-4 text-sm">
          {[["local_delivery", "Local delivery"], ["national_shipping", country === "GB" ? "UK-wide delivery" : "US-wide shipping"], ["international_shipping", "International shipping"]].map(([v, l]) => (
            <label key={v} className="flex items-center gap-2"><input type="checkbox" name="deliveryRegions[]" value={v} className="check" />{l}</label>))}
        </div>
      </section>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="acceptTerms" className="check mt-0.5" required /> I&apos;m authorised to act for this business and accept the <Link href="/legal/merchant-agreement" className="btn-link" target="_blank">merchant agreement</Link>.</label>
    </JsonForm>
  );
}
