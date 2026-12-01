import Link from "next/link";
import { loadMerchantPage } from "@/lib/merchant-page";
import { merchantAnalytics } from "@/lib/analytics";
import { BarSeries, Stat } from "@/components/Charts";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Merchant overview" };

export default async function Overview() {
  const d = await loadMerchantPage();
  const m = d.merchant;
  const a = await merchantAnalytics(d.merchantId, m.plan);
  const verified = d.websites.some((w: any) => w.verified_at);
  const steps = [
    { done: verified, label: "Verify you own your website", href: "/merchant/website" },
    { done: d.integrations.length > 0 && d.productStats.total > 0, label: "Connect your product catalogue", href: "/merchant/catalogue" },
    { done: d.delivery.some((x: any) => x.verified) || m.merchant_type !== "online" && d.stores.length > 0, label: "Confirm delivery or collection details", href: "/merchant/locations" },
    { done: m.merchant_type === "online" || d.stores.length > 0, label: "Add your shop locations and opening hours", href: "/merchant/locations" },
    { done: m.description?.length > 40, label: "Write a description shoppers will read", href: "/merchant/profile" },
    { done: m.status === "approved", label: "Approval by the STYLEFIND team", href: null },
  ];
  return (
    <div className="grid gap-6">
      {m.status === "rejected" || m.status === "suspended" ? (
        <div className="rounded-2xl bg-danger-soft p-5 text-danger"><p className="font-semibold capitalize">Listing {m.status}</p><p className="mt-1 text-sm">{m.status_reason}</p></div>
      ) : m.status === "pending" && (
        <div className="rounded-2xl bg-amber-soft p-5 text-amber"><p className="font-semibold">Your listing isn&apos;t live yet</p><p className="mt-1 text-sm">Complete the steps below. We review new retailers within two working days of website verification.</p></div>
      )}
      <section className="card p-5">
        <h2 className="font-semibold">Getting set up</h2>
        <ol className="mt-3 grid gap-2">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span className={`grid size-6 place-items-center rounded-full ${s.done ? "bg-moss text-white" : "border border-line-strong"}`}>{s.done && <Icon name="check" size={14} />}</span>
              {s.href && !s.done ? <Link href={s.href} className="btn-link">{s.label}</Link> : <span className={s.done ? "text-muted line-through" : ""}>{s.label}</span>}
            </li>
          ))}
        </ol>
      </section>
      <section>
        <div className="mb-3 flex items-end justify-between"><h2 className="font-semibold">Last {a.days} days</h2>{m.plan === "free" && <Link href="/merchant/billing" className="text-xs btn-link">Upgrade for 30–90 day history</Link>}</div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Search impressions" value={a.impressions} hint={a.sponsored_impressions ? `${a.sponsored_impressions} sponsored` : undefined} />
          <Stat label="Visits sent to your site" value={a.clicks} />
          <Stat label="Click-through rate" value={a.ctr == null ? "—" : `${(a.ctr * 100).toFixed(1)}%`} />
          <Stat label="Profile views" value={a.profile_views} />
        </div>
        <div className="card mt-3 p-5"><BarSeries data={a.daily as any} a="impressions" b="clicks" labelA="Impressions" labelB="Visits to your site" /></div>
        <p className="mt-2 text-xs text-muted">STYLEFIND counts visits we send to your website. We can&apos;t see what happens on your site, so we don&apos;t report sales.</p>
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5"><h2 className="font-semibold">Searches you appeared in</h2>
          {a.topQueries.length ? <ul className="mt-3 grid gap-1.5 text-sm">{a.topQueries.map((t) => <li key={t.query} className="flex justify-between"><span>{t.query}</span><span className="tabular-nums text-muted">{t.n}</span></li>)}</ul>
            : <p className="mt-2 text-sm text-muted">{m.plan === "free" ? "Available on Standard and Premium." : "No data yet."}</p>}
        </section>
        <section className="card p-5"><h2 className="font-semibold">Where visits came from</h2>
          {a.bySource.length ? <ul className="mt-3 grid gap-1.5 text-sm">{a.bySource.map((t) => <li key={t.source} className="flex justify-between"><span className="capitalize">{t.source.replace("_", " ")}</span><span className="tabular-nums text-muted">{t.n}</span></li>)}</ul> : <p className="mt-2 text-sm text-muted">No visits yet.</p>}
          {a.topProducts.length > 0 && <><h3 className="mt-4 text-sm font-semibold">Most-clicked products</h3><ul className="mt-2 grid gap-1 text-sm">{a.topProducts.map((t) => <li key={t.title} className="flex justify-between"><span className="truncate">{t.title}</span><span className="text-muted">{t.n}</span></li>)}</ul></>}
        </section>
      </div>
    </div>
  );
}
