/* Retailer result card and product tiles. Every fact shown is sourced; unknowns are said plainly. */
import Link from "next/link";
import { formatMoney, type Country } from "@/lib/money";
import { formatDistance } from "@/lib/geo";
import type { DeliverySummary, MerchantResult, ProductPreview } from "@/lib/search/types";
import { Icon } from "./Icon";
import { SaveButton } from "./Saved";

export const TYPE_LABEL = { physical: "Physical shop", online: "Online only", hybrid: "Shop + online" } as const;

export function MerchantAvatar({ name, logoUrl, size = 48 }: { name: string; logoUrl: string | null; size?: number }) {
  if (logoUrl) return <img src={logoUrl} alt="" width={size} height={size} className="rounded-xl border border-line object-cover" style={{ width: size, height: size }} />;
  const initials = name.replace(/\(demo\)/i, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-xl font-display text-lg text-white" style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${h} 35% 32%), hsl(${(h + 40) % 360} 40% 22%))` }}>
      {initials}
    </span>
  );
}

export function deliveryText(d: DeliverySummary, country: Country): string {
  const days = d.maxDays == null ? null : d.minDays != null && d.minDays !== d.maxDays ? `${d.minDays}–${d.maxDays} days` : d.maxDays === 0 ? "same day" : d.maxDays === 1 ? "next day" : `${d.maxDays} days`;
  const price = d.priceMinor == null ? "" : d.priceMinor === 0 ? " · free" : ` · ${formatMoney(d.priceMinor, d.currency ?? (country === "GB" ? "GBP" : "USD"))}${d.freeOverMinor ? `, free over ${formatMoney(d.freeOverMinor, d.currency ?? "GBP")}` : ""}`;
  const name = { local_delivery: "Local delivery", national_shipping: country === "GB" ? "UK delivery" : "US shipping", international_shipping: "International shipping", store_collection: "Store collection" }[d.kind];
  if (d.kind === "store_collection") return name;
  return `${name}${days ? ` · ${days}` : ""}${price}`;
}

export function DeliveryList({ delivery, country, compact = false }: { delivery: DeliverySummary[]; country: Country; compact?: boolean }) {
  const verified = delivery.filter((d) => d.verified);
  if (!verified.length) return <span className="text-xs text-muted"><Icon name="info" size={13} className="mr-1 inline" />Delivery information unavailable. Check the retailer&apos;s site.</span>;
  const list = compact ? verified.slice(0, 2) : verified;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {list.map((d, i) => (
        <li key={i} className={`badge ${d.kind === "store_collection" ? "badge-neutral" : d.maxDays != null && d.maxDays <= 1 ? "badge-moss" : "badge-neutral"}`}>
          <Icon name={d.kind === "store_collection" ? "store" : "truck"} size={12} />{deliveryText(d, country)}
        </li>
      ))}
      {compact && verified.length > 2 && <li className="badge badge-neutral">+{verified.length - 2} more</li>}
    </ul>
  );
}

function stockLabel(p: ProductPreview) {
  if (p.inStock === true) return <span className="text-moss">In stock</span>;
  if (p.inStock === false) return <span className="text-danger">Out of stock</span>;
  return <span className="text-muted">Stock unknown</span>;
}

export function ProductTile({ p, href, compact = false }: { p: ProductPreview; href: string; compact?: boolean }) {
  return (
    <div className="group relative min-w-0">
      <Link href={href} className="block" title={p.title}>
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-line bg-paper-2">
          {p.imageUrl ? (
            <img src={p.imageUrl} alt={p.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
          ) : <span className="grid size-full place-items-center text-xs text-muted">No image</span>}
          <span className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {p.compareAtMinor && p.compareAtMinor > p.priceMinor && <span className="badge badge-signal">Sale</span>}
            {p.yourSize && <span className="badge bg-moss text-white">Your size {p.yourSize}</span>}
          </span>
          {p.isDemo && <span className="badge absolute right-2 top-2 bg-ink/80 text-paper">Demo</span>}
        </div>
        <p className={`mt-2 line-clamp-2 font-medium leading-snug ${compact ? "text-[13px]" : "text-sm"}`}>{p.title}</p>
        <p className="mt-0.5 text-sm">
          <strong>{formatMoney(p.priceMinor, p.currency)}</strong>
          {p.compareAtMinor && p.compareAtMinor > p.priceMinor && <s className="ml-1.5 text-xs text-muted">{formatMoney(p.compareAtMinor, p.currency)}</s>}
        </p>
        {!compact && p.deliveredMinor != null && (
          <p className="text-xs text-ink-2">{p.deliveredMinor === p.priceMinor ? "Free delivery" : `${formatMoney(p.deliveredMinor, p.currency)} delivered`}{p.deliveryDays != null ? ` · ${p.deliveryDays === 0 ? "today" : p.deliveryDays === 1 ? "next day" : `${p.deliveryDays} days`}` : ""}</p>
        )}
        {!compact && (
          <p className="mt-0.5 text-xs">
            {stockLabel(p)}
            {p.sizes.length > 0 && <span className="text-muted"> · {p.sizes.slice(0, 6).join(", ")}{p.sizes.length > 6 ? "…" : ""}</span>}
          </p>
        )}
      </Link>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/5]"><span className="pointer-events-auto"><SaveButton id={p.id} priceMinor={p.priceMinor} currency={p.currency} title={p.title} /></span></div>
    </div>
  );
}

export function ResultCard({ r, country, searchEventId, query, index = 0 }: { r: MerchantResult; country: Country; searchEventId: string | null; query: string; index?: number }) {
  const ev = searchEventId ? `&e=${searchEventId}` : "";
  const src = r.sponsored ? "sponsored" : "search_result";
  const profile = `/shop/${r.slug}${query ? `?q=${encodeURIComponent(query)}` : ""}`;
  return (
    <article className={`card fade-up overflow-hidden ${r.sponsored ? "border-sponsor/40" : ""}`} style={{ animationDelay: `${Math.min(index, 6) * 40}ms` }}>
      <div className="flex flex-wrap items-start gap-4 p-4 sm:p-5">
        <MerchantAvatar name={r.name} logoUrl={r.logoUrl} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[17px] font-semibold tracking-tight"><Link href={profile} className="hover:underline">{r.name}</Link></h3>
            {r.sponsored && <span className="badge badge-sponsor" title="This retailer paid for this placement">Sponsored</span>}
            <span className="badge badge-neutral"><Icon name={r.merchantType === "online" ? "globe" : "store"} size={12} />{TYPE_LABEL[r.merchantType]}</span>
            {r.readyToday && <span className="badge bg-ink text-paper"><Icon name="bolt" size={12} />Ready today</span>}
            {r.isDemo && <span className="badge badge-amber">Demo data</span>}
          </div>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            {r.domain && <span className="inline-flex items-center gap-1"><Icon name="shield" size={13} className="text-moss" />{r.domain}</span>}
            {r.distanceKm != null && r.nearestStore && <span className="inline-flex items-center gap-1"><Icon name="pin" size={13} />{formatDistance(r.distanceKm, country)} · {r.nearestStore.city}</span>}
            {r.openLabel && <span className={r.openNow ? "font-medium text-moss" : ""}>{r.openLabel}</span>}
            {r.rating && <a href={r.rating.url} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1 hover:text-ink"><Icon name="star" size={13} />{r.rating.value.toFixed(1)} ({r.rating.count}) · {r.rating.source}</a>}
          </p>
          <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{r.description}</p>
          <div className="mt-2.5"><DeliveryList delivery={r.delivery} country={country} compact /></div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
          <a href={`/go/${r.slug}?s=${src}${ev}`} target="_blank" rel="noopener" className="btn btn-primary w-full sm:w-auto">Visit shop <Icon name="external" size={15} /></a>
          <Link href={profile} className="btn btn-ghost btn-sm w-full sm:w-auto">Shop profile</Link>
        </div>
      </div>
      {r.products.length > 0 && (
        <div className="border-t border-line bg-paper/40 px-4 py-4 sm:px-5">
          <p className="mb-3 text-xs font-semibold text-muted">
            {r.matchCount > 0 ? `${r.matchCount} matching product${r.matchCount === 1 ? "" : "s"}${r.lowestPriceMinor != null && r.currency ? ` · from ${formatMoney(r.lowestPriceMinor, r.currency)}` : ""}${r.lowestDeliveredMinor != null && r.currency ? ` (${formatMoney(r.lowestDeliveredMinor, r.currency)} delivered)` : ""}` : "From this shop"}
          </p>
          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible">
            {r.products.slice(0, 4).map((p) => (
              <div key={p.id} className="w-[42%] shrink-0 sm:w-auto"><ProductTile p={p} href={`/p/${p.id}${searchEventId ? `?e=${searchEventId}` : ""}`} /></div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
