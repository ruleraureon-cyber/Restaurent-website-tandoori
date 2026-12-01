import Link from "next/link";
import { q } from "@/lib/db";
import { getPrefs } from "@/lib/prefs";
import { formatMoney } from "@/lib/money";
import { Icon } from "@/components/Icon";

export const metadata = { title: "List your shop on STYLEFIND", description: "Get discovered by shoppers searching for what you sell. Customers buy on your own website." };

export default async function Merchants() {
  const { country } = await getPrefs();
  const currency = country === "GB" ? "GBP" : "USD";
  const plans = await q<{ code: string; monthly_minor: number; features: string[] }>("SELECT code, monthly_minor, features FROM plans WHERE currency=$1 AND active ORDER BY monthly_minor", [currency]);
  return (
    <div className="wrap py-12 md:py-20">
      <p className="eyebrow">For retailers and brands</p>
      <h1 className="display mt-3 max-w-4xl text-6xl md:text-8xl">Be found by people searching for <em className="text-signal">exactly</em> what you sell.</h1>
      <p className="mt-6 max-w-2xl text-lg text-ink-2">STYLEFIND sends shoppers to your own website. You keep your checkout, your customers and your margins. No marketplace fees on sales.</p>
      <div className="mt-8 flex flex-wrap gap-3"><Link href="/merchant/register" className="btn btn-signal h-12 px-7">List your shop</Link><Link href="/login" className="btn btn-ghost h-12">Sign in</Link></div>

      <section className="mt-20 grid gap-4 md:grid-cols-4">
        {[["user", "1. Register", "Tell us about your business: physical shop, online-only, or both."], ["shield", "2. Verify your website", "Add a DNS record, meta tag or file to prove you own your domain."],
          ["refresh", "3. Connect your catalogue", "Shopify, WooCommerce, Magento, Wix feeds, CSV/XML or our JSON feed. We sync automatically."], ["chart", "4. Get discovered", "Appear in relevant searches, with impressions and click analytics."]]
          .map(([i, t, d]) => <div key={t} className="card p-6"><Icon name={i as "user"} className="text-signal" size={22} /><h2 className="mt-4 font-semibold">{t}</h2><p className="mt-1.5 text-sm text-muted">{d}</p></div>)}
      </section>

      <section className="mt-20" id="pricing">
        <h2 className="display text-5xl">Plans</h2>
        <p className="mt-2 text-sm text-muted">Prices in {currency}, billed monthly by Stripe. Cancel any time. Prices are proposed launch pricing.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <div key={p.code} className={`card p-6 ${p.code === "standard" ? "border-ink" : ""}`}>
              <p className="eyebrow">{p.code}</p>
              <p className="mt-3 display text-5xl">{p.monthly_minor ? formatMoney(p.monthly_minor, currency) : "Free"}<span className="font-sans text-sm text-muted">{p.monthly_minor ? " / month" : ""}</span></p>
              <ul className="mt-5 grid gap-2 text-sm">{p.features.map((f) => <li key={f} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-moss" />{f}</li>)}</ul>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted">Sponsored placements are available separately. They are always labelled “Sponsored” and only appear when your products match the shopper&apos;s search. Product catalogue sync is included on every plan; Standard and Premium get more frequent syncs and analytics history.</p>
      </section>

      <section className="mt-20 grid gap-6 md:grid-cols-2">
        <div className="card p-6"><h3 className="font-semibold">What we never do</h3><ul className="mt-3 grid gap-2 text-sm text-ink-2">
          <li>Invent stock, prices, delivery times or ratings for your shop</li><li>Embed or frame your website, or run a checkout on your behalf</li>
          <li>Crawl your site without your authorisation</li><li>Claim to track purchases made on your site</li></ul></div>
        <div className="card p-6"><h3 className="font-semibold">What you control</h3><ul className="mt-3 grid gap-2 text-sm text-ink-2">
          <li>Which products appear in search</li><li>Store locations, opening hours and collection</li><li>Delivery regions and timescales you confirm</li><li>Optional referral / affiliate parameters on outbound links</li></ul></div>
      </section>
    </div>
  );
}
