import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrefs } from "@/lib/prefs";
import { productDetail } from "@/lib/products";
import { formatMoney } from "@/lib/money";
import { formatDistance } from "@/lib/geo";
import { DeliveryList, TYPE_LABEL } from "@/components/Results";
import { PriceHistory } from "@/components/PriceHistory";
import { SaveButton } from "@/components/Saved";
import { FitButton } from "@/components/FitProfile";
import { Icon } from "@/components/Icon";
import { ReportListing } from "@/components/ReportListing";

type P = Promise<{ id: string }>;
export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const { country } = await getPrefs();
  const d = await productDetail((await params).id, country, null, null);
  return d ? { title: `${d.product.title} · ${d.product.business_name}`, robots: d.product.is_demo ? { index: false } : undefined } : { title: "Product not found" };
}

export default async function ProductPage({ params, searchParams }: { params: P; searchParams: Promise<{ e?: string }> }) {
  const { id } = await params;
  const { e } = await searchParams;
  const { country, location, fit } = await getPrefs();
  const d = await productDetail(id, country, location, fit);
  if (!d) notFound();
  const p = d.product;
  const ev = e && /^[0-9a-f-]{36}$/.test(e) ? `&e=${e}` : "";
  const buy = `/go/${p.merchant_slug}?p=${p.id}&s=product_preview${ev}`;
  const sizes = [...new Set(d.variants.map((v) => v.size).filter(Boolean) as string[])];
  const synced = new Date(p.last_synced_at);
  return (
    <div className="wrap py-6 md:py-10">
      <Link href={`/shop/${p.merchant_slug}`} className="chip mb-5"><Icon name="back" size={14} />{p.business_name}</Link>
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-lg)] border border-line bg-paper-2">
          {p.image_url ? <img src={p.image_url} alt={p.title} className="size-full object-cover" referrerPolicy="no-referrer" /> : <span className="grid size-full place-items-center text-muted">No image</span>}
          {p.is_demo && <span className="badge absolute left-3 top-3 bg-ink/80 text-paper">Demo product</span>}
        </div>
        <div>
          {p.brand_name && <p className="eyebrow">{p.brand_name}</p>}
          <h1 className="display mt-2 text-4xl md:text-5xl">{p.title}</h1>
          <p className="mt-4 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl font-semibold">{formatMoney(p.price_minor, p.currency)}</span>
            {p.compare_at_minor > p.price_minor && <s className="text-muted">{formatMoney(p.compare_at_minor, p.currency)}</s>}
            {d.historyLow != null && p.price_minor <= d.historyLow && d.history.length > 1 && <span className="badge badge-moss"><Icon name="trendDown" size={12} />Lowest price we&apos;ve tracked</span>}
          </p>

          <div className="card mt-5 grid gap-3 p-4 text-sm">
            <div className="flex items-start gap-3"><Icon name="truck" className="mt-0.5 text-muted" />
              <div>{d.delivered ? <><strong>{formatMoney(d.delivered.totalMinor, p.currency)} delivered</strong> <span className="text-muted">({d.delivered.deliveryMinor ? `${formatMoney(d.delivered.deliveryMinor, p.currency)} delivery` : "free delivery"}{d.delivered.maxDays != null ? `, ${d.delivered.maxDays === 0 ? "today" : d.delivered.maxDays === 1 ? "next day" : `up to ${d.delivered.maxDays} days`}` : ""})</span></>
                : <span className="text-muted">Delivery cost not confirmed by the retailer. Check at checkout.</span>}
                {d.fastest && <p className="mt-1"><strong>{formatMoney(d.fastest.totalMinor, p.currency)}</strong> <span className="text-muted">for {d.fastest.maxDays === 0 ? "same-day" : d.fastest.maxDays === 1 ? "next-day" : "faster"} delivery</span></p>}
                <p className="mt-1 text-xs text-muted">The total uses the retailer&apos;s confirmed delivery prices. No hidden fees are added by STYLEFIND.</p></div></div>
            {d.nearest && <div className="flex items-start gap-3"><Icon name="store" className="mt-0.5 text-muted" />
              <div><strong>{d.nearest.name}</strong>{d.nearest.km != null && <span className="text-muted"> · {formatDistance(d.nearest.km, country)}</span>}
                {d.nearest.open && <p className={d.nearest.openNow ? "text-moss" : "text-muted"}>{d.nearest.open}</p>}
                {d.nearest.collection && <p className="text-xs text-muted">Collection available. Ask the shop to hold it.</p>}</div></div>}
            <div className="flex items-start gap-3"><Icon name="clock" className="mt-0.5 text-muted" />
              <p className="text-muted">Stock and price from {p.business_name}&apos;s catalogue, updated {synced.toLocaleString(country === "GB" ? "en-GB" : "en-US", { dateStyle: "medium", timeStyle: "short" })}.</p></div>
          </div>

          {sizes.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between gap-3"><p className="label">Sizes</p><FitButton fit={fit} country={country} compact /></div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {sizes.map((s) => { const inStock = d.sizesInStock.includes(s.toUpperCase()); const mine = d.wantedSizes.includes(s.toUpperCase());
                  return <span key={s} className={`chip cursor-default ${mine ? "border-ink" : ""} ${inStock ? "" : "text-muted line-through"}`} title={inStock ? "In stock" : "Out of stock"}>{s}{mine && <span className="text-[10px] font-bold text-signal">YOU</span>}</span>; })}
              </div>
              {fit && <p className={`mt-2 text-sm ${d.yourSize ? "text-moss" : "text-amber"}`}>{d.yourSize ? `Your size (${d.yourSize}) is in stock.` : d.wantedSizes.length ? "Your size isn't showing as in stock." : "Add sizes for this kind of item to check fit."}</p>}
            </div>
          )}

          <div className="mt-6 grid gap-2 sm:grid-cols-[1fr_auto]">
            <a href={buy} target="_blank" rel="noopener" className="btn btn-signal h-13 text-[15px]">Buy at {p.business_name} <Icon name="external" size={16} /></a>
            <SaveButton id={p.id} priceMinor={p.price_minor} currency={p.currency} title={p.title} variant="button" />
          </div>
          <p className="mt-2 text-xs text-muted">You&apos;ll check out on {p.domain ?? "the retailer's website"}, with their returns policy and customer service.</p>
          {p.description && <p className="mt-6 whitespace-pre-line text-[15px] text-ink-2">{p.description}</p>}

          <section className="mt-8"><h2 className="eyebrow mb-3">Price history</h2><PriceHistory points={d.history} currency={p.currency} current={p.price_minor} /></section>
          <section className="mt-8"><h2 className="eyebrow mb-3">Delivery options</h2><DeliveryList delivery={d.delivery} country={country} /></section>
        </div>
      </div>

      {d.alternatives.length > 0 && (
        <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="display text-4xl">Compare at other shops</h2>
            {d.cheaperElsewhere > 0 && <span className="badge badge-moss">{d.cheaperElsewhere} similar item{d.cheaperElsewhere > 1 ? "s" : ""} cheaper elsewhere</span>}
          </div>
          <div className="no-scrollbar -mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-2">
            {d.alternatives.map((a: any) => (
              <Link key={a.id} href={`/p/${a.id}`} className="w-[200px] shrink-0">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-line bg-paper-2">{a.image_url && <img src={a.image_url} alt="" loading="lazy" className="size-full object-cover" />}</div>
                <p className="mt-2 line-clamp-2 text-sm font-medium">{a.title}</p>
                <p className="text-sm"><strong>{formatMoney(a.price_minor, a.currency)}</strong>{a.currency === p.currency && a.price_minor < p.price_minor && <span className="ml-1.5 text-xs text-moss">{formatMoney(p.price_minor - a.price_minor, p.currency)} less</span>}</p>
                <p className="text-xs text-muted">{a.business_name} · {a.km != null ? formatDistance(a.km, country) : TYPE_LABEL[a.merchant_type as "online"]}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
      <div className="mt-10"><ReportListing productId={p.id} /></div>
    </div>
  );
}
