import { loadMerchantPage } from "@/lib/merchant-page";
import { q } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { INTEGRATION_LABELS } from "@/lib/integrations/platforms";
import { ActionButton } from "@/components/JsonForm";
import { AddIntegration } from "./AddIntegration";

export const metadata = { title: "Product catalogue" };

export default async function Catalogue() {
  const d = await loadMerchantPage();
  const verified = d.websites.some((w: any) => w.verified_at);
  const products = await q<any>(`SELECT id, title, price_minor, currency, in_stock, visibility, image_url, last_synced_at, cardinality(sizes) AS n_sizes, cardinality(colours) AS n_colours
                                   FROM products WHERE merchant_id=$1 ORDER BY updated_at DESC LIMIT 200`, [d.merchantId]);
  const s = d.productStats;
  const issues = [
    [s.no_image, "have no image"], [s.no_colour, "have no colour"], [s.no_size, "have no sizes"], [s.thin_description, "have a very short description"],
    [s.no_gender, "aren't tagged men's / women's / kids'"], [s.unknown_stock, "don't report stock, so shoppers see “stock unknown”"],
  ].filter(([n]) => (n as number) > 0) as [number, string][];
  return (
    <div className="grid gap-6">
      <section className="card p-6">
        <h2 className="text-lg font-semibold">Connected catalogues</h2>
        {!verified && <p className="mt-2 rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber">Verify your website first. We only import products from domains you&apos;ve proved you own.</p>}
        {d.integrations.length === 0 ? <p className="mt-2 text-sm text-muted">No catalogue connected yet.</p> : (
          <ul className="mt-4 grid gap-3">
            {d.integrations.map((i: any) => (
              <li key={i.id} className="rounded-xl border border-line p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{INTEGRATION_LABELS[i.kind]?.label ?? i.kind}</p>
                  <span className={`badge ${i.status === "active" ? "badge-moss" : i.status === "error" ? "badge-danger" : "badge-neutral"}`}>{i.status}</span>
                  <span className="truncate text-xs text-muted">{i.feed_url}</span>
                </div>
                {i.last_run && (
                  <p className="mt-2 text-sm">
                    Last sync {new Date(i.last_run.started_at).toLocaleString()}: <strong className={i.last_run.status === "failed" ? "text-danger" : ""}>{i.last_run.status}</strong>
                    {i.last_run.status !== "failed" ? ` · ${i.last_run.fetched} fetched, ${i.last_run.created} added, ${i.last_run.updated} updated, ${i.last_run.deleted} removed${i.last_run.skipped ? `, ${i.last_run.skipped} skipped` : ""}` : ` · ${i.last_run.error}`}
                  </p>
                )}
                {i.last_run?.log?.length > 0 && <details className="mt-1 text-xs"><summary className="cursor-pointer text-muted">Sync log ({i.last_run.log.length})</summary><ul className="mt-1 max-h-40 overflow-y-auto">{i.last_run.log.map((l: string, n: number) => <li key={n}>{l}</li>)}</ul></details>}
                <p className="mt-1 text-xs text-muted">Next automatic sync {new Date(i.next_sync_at).toLocaleString()} (every {Math.round(i.sync_interval_minutes / 60)} h){i.consecutive_failures ? ` · ${i.consecutive_failures} failures in a row` : ""}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ActionButton action={`/api/merchant/integrations/${i.id}/sync`} label="Sync now" className="btn btn-primary btn-sm" />
                  <ActionButton action={`/api/merchant/integrations/${i.id}`} method="PATCH" body={{ status: i.status === "active" ? "paused" : "active" }} label={i.status === "active" ? "Pause" : "Resume"} />
                  <ActionButton action={`/api/merchant/integrations/${i.id}`} method="DELETE" body={{ removeProducts: true }} label="Disconnect" className="btn btn-danger btn-sm" confirm="Disconnect this catalogue and remove its products from STYLEFIND?" />
                </div>
              </li>
            ))}
          </ul>
        )}
        {verified && <AddIntegration labels={INTEGRATION_LABELS} domain={d.websites.find((w: any) => w.verified_at)?.domain} />}
      </section>

      {issues.length > 0 && (
        <section className="card p-6">
          <h2 className="text-lg font-semibold">Catalogue health</h2>
          <p className="mt-1 text-sm text-muted">Complete product data ranks better and matches more searches. Fix these in your store, then sync.</p>
          <ul className="mt-3 grid gap-1.5 text-sm">{issues.map(([n, t]) => <li key={t}><strong>{n}</strong> of {s.total} products {t}</li>)}</ul>
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-5"><h2 className="text-lg font-semibold">Products ({s.total})</h2><span className="text-xs text-muted">{s.visible} shown in search · {s.in_stock} in stock</span></div>
        {products.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Products appear here after your first sync.</p> : (
          <div className="overflow-x-auto"><table className="table">
            <thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Data</th><th>Search</th></tr></thead>
            <tbody>{products.map((p) => (
              <tr key={p.id}>
                <td className="flex min-w-60 items-center gap-3">{p.image_url && <img src={p.image_url} alt="" className="size-10 rounded-lg object-cover" />}<span>{p.title}</span></td>
                <td className="tabular-nums">{formatMoney(p.price_minor, p.currency)}</td>
                <td>{p.in_stock === true ? <span className="text-moss">In stock</span> : p.in_stock === false ? <span className="text-danger">Out</span> : <span className="text-muted">Unknown</span>}</td>
                <td className="text-xs text-muted">{p.n_sizes} sizes · {p.n_colours} colours</td>
                <td>{p.visibility === "hidden_by_admin" ? <span className="badge badge-danger">Hidden by moderator</span> :
                  <ActionButton action={`/api/merchant/products/${p.id}`} method="PATCH" body={{ visible: p.visibility !== "visible" }} label={p.visibility === "visible" ? "Hide" : "Show"} />}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
