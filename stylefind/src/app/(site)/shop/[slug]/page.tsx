import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { shopProfile } from "@/lib/shops";
import { getPrefs } from "@/lib/prefs";
import { search } from "@/lib/search/engine";
import { q as dbq } from "@/lib/db";
import { formatDistance, haversineKm } from "@/lib/geo";
import { DeliveryList, MerchantAvatar, ProductTile, TYPE_LABEL } from "@/components/Results";
import { Icon } from "@/components/Icon";
import { ReportListing } from "@/components/ReportListing";

type Params = Promise<{ slug: string }>;
type SP = Promise<{ q?: string }>;
const DAYS: [string, string][] = [["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"]];

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await shopProfile((await params).slug);
  if (!p) return { title: "Shop not found" };
  return { title: p.merchant.business_name, description: p.merchant.description.slice(0, 160), robots: p.merchant.is_demo ? { index: false } : undefined };
}

export default async function ShopPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { slug } = await params;
  const { q } = await searchParams;
  const p = await shopProfile(slug);
  if (!p) notFound();
  const { country, location } = await getPrefs();
  const m = p.merchant;
  await dbq("INSERT INTO profile_views (merchant_id) VALUES ($1)", [m.id]).catch(() => {});

  // Matching products when the customer arrived from a search.
  let matching: typeof p.products = [];
  if (q) {
    const r = await search({ query: q, country: m.country, log: false, pageSize: 30 });
    matching = r.results.find((x) => x.id === m.id)?.products ?? [];
  }
  const matchIds = new Set(matching.map((x) => x.id));
  const others = p.products.filter((x) => !matchIds.has(x.id));
  const jsonLd = {
    "@context": "https://schema.org", "@type": m.merchant_type === "online" ? "OnlineStore" : "ClothingStore", name: m.business_name, url: m.website, description: m.description,
    ...(p.stores[0] ? { address: { "@type": "PostalAddress", streetAddress: p.stores[0].address_line1, addressLocality: p.stores[0].city, postalCode: p.stores[0].postal_code, addressCountry: p.stores[0].country } } : {}),
  };

  return (
    <div className="pb-10">
      {!m.is_demo && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <div className="relative h-40 border-b border-line bg-paper-2 md:h-56">
        {(m.cover_image_url ?? p.products[0]?.imageUrl) && <img src={m.cover_image_url ?? p.products[0]?.imageUrl!} alt="" className="size-full object-cover opacity-80" />}
        <div className="absolute inset-0 bg-gradient-to-t from-paper via-paper/30 to-transparent" />
      </div>
      <div className="wrap -mt-12 md:-mt-16">
        <Link href={q ? `/search?q=${encodeURIComponent(q)}` : "/"} className="chip relative mb-4"><Icon name="back" size={14} />{q ? `Back to “${q}”` : "Back"}</Link>
        <div className="card relative flex flex-wrap items-start gap-5 p-5 md:p-7">
          <MerchantAvatar name={m.business_name} logoUrl={m.logo_url} size={72} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="display text-4xl md:text-5xl">{m.business_name}</h1>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <span className="badge badge-neutral"><Icon name={m.merchant_type === "online" ? "globe" : "store"} size={12} />{TYPE_LABEL[m.merchant_type as "online"]}</span>
              {m.domain && <span className="badge badge-moss"><Icon name="shield" size={12} />Verified owner of {m.domain}</span>}
              {m.price_tier && <span className="badge badge-neutral capitalize">{m.price_tier === "budget" ? "Affordable" : m.price_tier}</span>}
              {m.is_demo && <span className="badge badge-amber">Demo retailer: fictional test data</span>}
            </div>
            <p className="mt-3 max-w-2xl text-[15px] text-ink-2">{m.description}</p>
            {p.rating && <p className="mt-2 text-sm"><Icon name="star" size={14} className="mr-1 inline text-amber" />{Number(p.rating.rating).toFixed(1)} from {p.rating.review_count} reviews · <a className="btn-link" href={p.rating.source_url} target="_blank" rel="noopener nofollow">{p.rating.source_name}</a></p>}
          </div>
          <div className="flex w-full flex-col gap-2 md:w-auto">
            {m.domain ? (
              <a href={`/go/${m.slug}?s=profile`} target="_blank" rel="noopener" className="btn btn-signal h-13 px-7 text-[15px]">VISIT OFFICIAL WEBSITE <Icon name="external" size={16} /></a>
            ) : <span className="badge badge-amber">Website not yet verified</span>}
            <p className="text-center text-xs text-muted">Opens {m.domain} in a new tab. You buy from them directly.</p>
          </div>
        </div>

        {matching.length > 0 && (
          <section className="mt-10">
            <h2 className="display text-3xl">Matching “{q}”</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{matching.map((x) => <ProductTile key={x.id} p={x} href={`/go/${m.slug}?p=${x.id}&s=product_preview`} />)}</div>
          </section>
        )}

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_340px]">
          <section>
            <h2 className="display text-3xl">{matching.length ? "More from this shop" : "Products"}</h2>
            <p className="mt-1 text-xs text-muted">{p.productCount} products from the retailer&apos;s catalogue{p.lastSynced ? `, last updated ${new Date(p.lastSynced).toLocaleString(country === "GB" ? "en-GB" : "en-US", { dateStyle: "medium", timeStyle: "short" })}` : ""}. Prices and stock can change, so check on their site.</p>
            {others.length ? (
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">{others.map((x) => <ProductTile key={x.id} p={x} href={`/go/${m.slug}?p=${x.id}&s=product_preview`} />)}</div>
            ) : !matching.length && <p className="card mt-4 p-5 text-sm text-muted">This retailer hasn&apos;t connected a product catalogue yet. Visit their website to browse.</p>}
          </section>
          <aside className="grid content-start gap-4">
            <div className="card p-5">
              <h2 className="eyebrow">Delivery & collection</h2>
              <div className="mt-3"><DeliveryList delivery={p.delivery.filter((d: any) => d.country === country)} country={country} /></div>
              {p.delivery.some((d: any) => d.country !== country && d.verified) && <p className="mt-3 text-xs text-muted">Also ships to {p.delivery.filter((d: any) => d.country !== country && d.verified).map((d: any) => (d.country === "GB" ? "the UK" : "the USA")).filter((v: string, i: number, a: string[]) => a.indexOf(v) === i).join(", ")}.</p>}
              <p className="mt-3 text-xs text-muted">As confirmed by the retailer. A shop being nearby doesn&apos;t mean it delivers to you.</p>
            </div>
            {p.stores.length > 0 && (
              <div className="card p-5">
                <h2 className="eyebrow">Shop locations</h2>
                <ul className="mt-3 grid gap-5">
                  {p.stores.map((s: any) => (
                    <li key={s.id}>
                      <p className="font-semibold">{s.name}</p>
                      <p className="text-sm text-ink-2">{[s.address_line1, s.address_line2, s.city, s.region, s.postal_code].filter(Boolean).join(", ")}</p>
                      <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                        {location && <span className="badge badge-neutral"><Icon name="pin" size={11} />{formatDistance(haversineKm(location, s), country)} away</span>}
                        {s.offers_collection && <span className="badge badge-moss">Collection available</span>}
                      </p>
                      {Object.keys(s.opening_hours ?? {}).length > 0 && (
                        <details className="mt-2 text-sm"><summary className="cursor-pointer text-muted">Opening hours</summary>
                          <table className="mt-2 w-full text-xs"><tbody>{DAYS.map(([k, l]) => <tr key={k}><td className="py-0.5 text-muted">{l}</td><td className="py-0.5 text-right">{(s.opening_hours[k] ?? []).map((r: string[]) => r.join("–")).join(", ") || "Closed"}</td></tr>)}</tbody></table>
                        </details>
                      )}
                      <a className="btn-link mt-2 inline-block text-xs" target="_blank" rel="noopener" href={`https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=17/${s.lat}/${s.lng}`}>Open map</a>
                      {s.phone && <a className="btn-link ml-3 mt-2 inline-block text-xs" href={`tel:${s.phone}`}>{s.phone}</a>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ReportListing merchantId={m.id} />
          </aside>
        </div>
      </div>
    </div>
  );
}
