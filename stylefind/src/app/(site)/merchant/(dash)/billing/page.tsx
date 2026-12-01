import { loadMerchantPage } from "@/lib/merchant-page";
import { q } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { stripeEnabled } from "@/lib/stripe";
import { BillingButtons } from "./BillingButtons";

export const metadata = { title: "Plan & billing" };

export default async function Billing({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const d = await loadMerchantPage();
  const { status } = await searchParams;
  const currency = d.merchant.country === "GB" ? "GBP" : "USD";
  const plans = await q<{ code: string; monthly_minor: number; features: string[] }>("SELECT code, monthly_minor, features FROM plans WHERE currency=$1 AND active ORDER BY monthly_minor", [currency]);
  return (
    <div className="grid gap-6">
      {status === "success" && <p className="rounded-xl bg-moss-soft px-4 py-3 text-sm text-moss">Thanks! Your plan updates as soon as Stripe confirms the payment (usually within a minute).</p>}
      {!stripeEnabled() && <p className="rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber">Billing isn&apos;t switched on in this environment (no Stripe keys configured). Plans are shown for reference and no payment can be taken.</p>}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <div key={p.code} className={`card p-6 ${d.merchant.plan === p.code ? "border-ink" : ""}`}>
            <div className="flex items-center justify-between"><p className="eyebrow">{p.code}</p>{d.merchant.plan === p.code && <span className="badge badge-moss">Current</span>}</div>
            <p className="display mt-3 text-4xl">{p.monthly_minor ? formatMoney(p.monthly_minor, currency) : "Free"}{p.monthly_minor > 0 && <span className="font-sans text-sm text-muted"> / month</span>}</p>
            <ul className="mt-4 grid gap-1.5 text-sm">{p.features.map((f) => <li key={f}>· {f}</li>)}</ul>
            {p.code !== "free" && d.merchant.plan !== p.code && <div className="mt-5"><BillingButtons mode="checkout" plan={p.code as "standard"} disabled={!stripeEnabled() || d.merchant.status !== "approved"} /></div>}
          </div>
        ))}
      </div>
      {d.subscription && (
        <section className="card p-6">
          <h2 className="font-semibold">Subscription</h2>
          <p className="mt-1 text-sm">Status: <strong>{d.subscription.status}</strong>{d.subscription.current_period_end ? ` · renews ${new Date(d.subscription.current_period_end).toLocaleDateString()}` : ""}</p>
          <div className="mt-4"><BillingButtons mode="portal" disabled={!stripeEnabled()} /></div>
        </section>
      )}
      <p className="text-xs text-muted">Sponsored placements are arranged with our team and are always labelled “Sponsored” to shoppers. Contact support to discuss.</p>
    </div>
  );
}
