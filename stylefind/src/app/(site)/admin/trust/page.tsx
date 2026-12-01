import { trustChecks } from "@/lib/admin";
import { formatMoney } from "@/lib/money";

export default async function Trust() {
  const t = await trustChecks();
  const Empty = () => <p className="mt-2 text-sm text-muted">Nothing flagged.</p>;
  return (
    <div className="grid gap-6">
      <p className="text-sm text-muted">Automated rule-based checks. They flag things for a person to review and never act on their own.</p>
      <section className="card p-5"><h2 className="font-semibold">Possible duplicate listings across retailers</h2><p className="text-xs text-muted">Same image and similar title at different merchants. Can indicate resellers or copied listings.</p>
        {t.duplicates.length ? <table className="table mt-2"><tbody>{t.duplicates.map((d, i) => <tr key={i}><td>{d.a_title}<div className="text-xs text-muted">{d.a_merchant}</div></td><td>{d.b_title}<div className="text-xs text-muted">{d.b_merchant}</div></td><td>{d.sim}</td></tr>)}</tbody></table> : <Empty />}</section>
      <section className="card p-5"><h2 className="font-semibold">Suspiciously low prices for premium/luxury listings</h2><p className="text-xs text-muted">Under 15% of the category median. Possible counterfeit or scam.</p>
        {t.priceOutliers.length ? <table className="table mt-2"><tbody>{t.priceOutliers.map((p) => <tr key={p.id}><td>{p.title}<div className="text-xs text-muted">{p.merchant}</div></td><td>{formatMoney(p.price_minor, p.currency)}</td><td className="text-xs text-muted">median {formatMoney(p.median_minor, p.currency)}</td></tr>)}</tbody></table> : <Empty />}</section>
      <section className="card p-5"><h2 className="font-semibold">Failing catalogue syncs</h2>{t.failingSyncs.length ? <ul className="mt-2 text-sm">{t.failingSyncs.map((f, i) => <li key={i}>{f.business_name} · {f.kind} · {f.consecutive_failures} failures · {f.status}</li>)}</ul> : <Empty />}</section>
      <section className="card p-5"><h2 className="font-semibold">Stale catalogues (no update in 3+ days)</h2>{t.staleCatalogues.length ? <ul className="mt-2 text-sm">{t.staleCatalogues.map((f, i) => <li key={i}>{f.business_name} · last {new Date(f.last_synced_at).toLocaleString()}</li>)}</ul> : <Empty />}</section>
    </div>
  );
}
