import Link from "next/link";
import { platformAnalytics, revenueReport } from "@/lib/analytics";
import { serviceStatus } from "@/lib/env";
import { formatMoney } from "@/lib/money";
import { hasPostgis } from "@/lib/db";
import { Stat } from "@/components/Charts";
import { TrendSummary } from "./TrendSummary";

export default async function AdminHome() {
  const [a, rev, postgis] = await Promise.all([platformAnalytics(30), revenueReport(), hasPostgis()]);
  const t = a.totals;
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Searches (30 days)" value={t.searches} hint={`${t.zero_result} with no results`} />
        <Stat label="Visits sent to retailers" value={t.referrals} />
        <Stat label="Search latency" value={t.avg_ms != null ? `${t.avg_ms} ms` : "—"} hint={t.p95_ms != null ? `p95 ${t.p95_ms} ms` : undefined} />
        <Stat label="Live products" value={t.live_products} hint={`${t.approved_merchants} approved retailers`} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Link href="/admin/merchants?status=pending" className="card card-hover p-5"><p className="text-sm text-muted">Applications waiting</p><p className="text-3xl font-semibold">{t.pending_merchants}</p></Link>
        <Link href="/admin/reports" className="card card-hover p-5"><p className="text-sm text-muted">Open listing reports</p><p className="text-3xl font-semibold">{t.open_reports}</p></Link>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5"><h2 className="font-semibold">Top searches</h2>
          <table className="table mt-2"><thead><tr><th>Query</th><th>Count</th><th>Avg shops</th></tr></thead><tbody>{a.topQueries.map((r) => <tr key={r.query}><td>{r.query}</td><td>{r.n}</td><td>{r.avg_results}</td></tr>)}</tbody></table></section>
        <section className="card p-5"><h2 className="font-semibold">Searches with no results</h2><p className="text-xs text-muted">Demand we can&apos;t serve yet: retailer recruitment targets.</p>
          <table className="table mt-2"><thead><tr><th>Query</th><th>Count</th></tr></thead><tbody>{a.zeroQueries.map((r) => <tr key={r.query}><td>{r.query}</td><td>{r.n}</td></tr>)}</tbody></table></section>
      </div>
      <TrendSummary />
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5"><h2 className="font-semibold">Retailers receiving most visits</h2>
          <table className="table mt-2"><tbody>{a.topMerchants.map((r) => <tr key={r.slug}><td><Link className="btn-link" href={`/shop/${r.slug}`}>{r.business_name}</Link></td><td className="text-right">{r.clicks}</td></tr>)}</tbody></table></section>
        <section className="card p-5"><h2 className="font-semibold">Subscription revenue</h2><p className="text-xs text-muted">Monthly recurring revenue from active Stripe subscriptions. Referral income isn&apos;t estimated.</p>
          {rev.length ? <table className="table mt-2"><thead><tr><th>Plan</th><th>Active</th><th>MRR</th></tr></thead><tbody>{rev.map((r) => <tr key={r.plan + r.currency}><td className="capitalize">{r.plan}</td><td>{r.active}</td><td>{formatMoney(r.mrr_minor, r.currency)}</td></tr>)}</tbody></table> : <p className="mt-3 text-sm text-muted">No paid subscriptions recorded.</p>}</section>
      </div>
      <section className="card p-5"><h2 className="font-semibold">Services</h2>
        <ul className="mt-3 grid gap-2 text-sm md:grid-cols-2">
          {serviceStatus().map((s) => <li key={s.name} className="flex items-start gap-2"><span className={`badge ${s.configured ? "badge-moss" : s.required ? "badge-danger" : "badge-amber"}`}>{s.configured ? "Configured" : s.required ? "Missing" : "Not set"}</span><span>{s.name}{!s.configured && s.fallback ? <span className="text-muted"> · fallback: {s.fallback}</span> : ""}</span></li>)}
          <li className="flex items-start gap-2"><span className={`badge ${postgis ? "badge-moss" : "badge-amber"}`}>{postgis ? "Enabled" : "Not installed"}</span><span>PostGIS{!postgis && <span className="text-muted"> · fallback: SQL great-circle distance</span>}</span></li>
        </ul></section>
    </div>
  );
}
