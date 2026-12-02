import Link from "next/link";
import { getPrefs } from "@/lib/prefs";
import { categoryList, homeSections, trendingSearches } from "@/lib/home";
import { SearchBar } from "@/components/SearchBar";
import { ShopRow } from "@/components/ShopCards";
import { InstallPrompt } from "@/components/ClientBits";
import { RecentForYou } from "@/components/RecentForYou";
import { Icon } from "@/components/Icon";
import { FitButton } from "@/components/FitProfile";

export const dynamic = "force-dynamic";

const CATEGORY_QUERY: Record<string, string> = {
  mens: "?gender=men&q=men's", womens: "?gender=women&q=women's", kids: "?gender=kids&q=kids", shoes: "?cat=shoes&q=shoes", accessories: "?cat=accessories&q=accessories",
  sportswear: "?cat=sportswear&q=sportswear", streetwear: "?cat=streetwear&q=streetwear", luxury: "?cat=luxury&q=luxury", formalwear: "?cat=formalwear&q=formalwear",
  casualwear: "?cat=casualwear&q=casual", winterwear: "?cat=winterwear&q=winter", summerwear: "?cat=summerwear&q=summer",
};
const CATEGORY_GLYPH: Record<string, string> = { mens: "M", womens: "W", kids: "K", shoes: "Sh", accessories: "Ac", sportswear: "Sp", streetwear: "St", luxury: "Lx", formalwear: "Fm", casualwear: "Ca", winterwear: "Wi", summerwear: "Su" };

export default async function Home() {
  const { country, location, fit } = await getPrefs();
  const [sections, trending, categories] = await Promise.all([homeSections(country, location), trendingSearches(country), categoryList()]);
  const popular = trending.length ? trending : country === "GB"
    ? ["black trousers", "waterproof jacket", "chelsea boots", "oversized hoodie", "linen shirt", "kids raincoat"]
    : ["black leather jacket", "sneakers size 10", "down parka", "linen shirt", "board shorts", "silk dress"];
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.55]" style={{ background: "radial-gradient(60% 80% at 85% 0%, var(--signal-soft), transparent 60%), radial-gradient(50% 60% at 0% 100%, var(--paper-2), transparent 70%)" }} />
        <div className="wrap relative pb-12 pt-7 md:pb-20 md:pt-20">
          <p className="eyebrow fade-up hidden sm:block">{country === "GB" ? "United Kingdom" : "United States"} · independent shops & fashion brands</p>
          <h1 className="display fade-up mt-3 max-w-4xl text-[40px] sm:text-[72px] md:text-[96px]" style={{ animationDelay: "60ms" }}>
            Find it. <em className="text-signal">Then buy it</em> from the shop that makes it.
          </h1>
          <p className="fade-up mt-4 max-w-xl text-[15px] text-ink-2 sm:mt-5 sm:text-[17px]" style={{ animationDelay: "120ms" }}>
            Search independent shops near you and online brands at once. See who has it in your size, the real price delivered, and which shops are open right now. Then buy straight from the shop.
          </p>
          <div className="fade-up mt-6 max-w-2xl sm:mt-8" style={{ animationDelay: "180ms" }}><SearchBar trending={trending} country={country} /></div>
          <div className="fade-up mt-4 flex flex-wrap items-center gap-2" style={{ animationDelay: "240ms" }}>
            <span className="text-xs font-semibold text-muted">{trending.length ? "Trending:" : "Popular:"}</span>
            {popular.slice(0, 6).map((t) => <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="chip">{t}</Link>)}
          </div>
        </div>
      </section>

      <div className="wrap">
        <section className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="What you can do">
          <Link href="/search?q=new+in&today=1" className="card card-hover group relative overflow-hidden bg-ink p-5 text-paper sm:col-span-2 lg:col-span-1 lg:row-span-2">
            <Icon name="bolt" size={26} className="text-signal" />
            <h2 className="display mt-6 text-4xl leading-none">Ready today</h2>
            <p className="mt-3 text-sm text-paper/80">Shops near you that are open right now and have it in stock, plus confirmed same-day delivery. No waiting a week for a parcel.</p>
            <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-signal">{location ? `Near ${location.label}` : "Add a postcode to start"} <Icon name="chevron" size={15} /></span>
          </Link>
          <Link href="/snap" className="card card-hover p-5"><Icon name="camera" size={22} className="text-signal" /><h2 className="mt-4 text-lg font-semibold">Snap & Find</h2><p className="mt-1 text-sm text-muted">Photograph a look you love. We find those pieces at real shops.</p></Link>
          <div className="card p-5"><Icon name="ruler" size={22} className="text-signal" /><h2 className="mt-4 text-lg font-semibold">Your size, in stock</h2><p className="mt-1 text-sm text-muted">Tell us your sizes once. We flag items where the shop actually has them.</p><div className="mt-3"><FitButton fit={fit} country={country} compact /></div></div>
          <Link href="/saved" className="card card-hover p-5"><Icon name="trendDown" size={22} className="text-signal" /><h2 className="mt-4 text-lg font-semibold">Price-drop tracking</h2><p className="mt-1 text-sm text-muted">Tap the heart. We show you when the shop lowers the price, with no account needed.</p></Link>
          <div className="card p-5 sm:col-span-2 lg:col-span-2"><Icon name="truck" size={22} className="text-signal" /><h2 className="mt-4 text-lg font-semibold">The real price, delivered</h2><p className="mt-1 text-sm text-muted">Every result shows the total to your door using the shop&apos;s confirmed delivery price, and you can sort by it. Then compare the same item across shops before you buy.</p></div>
        </section>

        <section className="mt-12" aria-labelledby="cats">
          <h2 id="cats" className="eyebrow mb-4">Browse by category</h2>
          <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6">
            {categories.map((c) => (
              <Link key={c.slug} href={`/search${CATEGORY_QUERY[c.slug] ?? `?q=${c.slug}`}`} className="card card-hover group flex min-w-0 items-center gap-2.5 p-2.5 sm:gap-3 sm:p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-paper-2 font-display text-lg text-ink transition-colors group-hover:bg-signal group-hover:text-white">{CATEGORY_GLYPH[c.slug] ?? c.name[0]}</span>
                <span className="min-w-0 text-[13px] font-semibold leading-tight [overflow-wrap:anywhere]">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>

        <RecentForYou />

        {location ? (
          sections.nearby.length ? <ShopRow title="Shops near you" subtitle={`Physical shops close to ${location.label}`} shops={sections.nearby} country={country} href="/search?q=clothing+stores+near+me" />
            : <p className="mt-14 card p-5 text-sm text-muted">No listed shops within about 35 miles of {location.label} yet. Online brands below still deliver to you.</p>
        ) : (
          <div className="card mt-14 flex flex-wrap items-center gap-4 p-5">
            <span className="grid size-11 place-items-center rounded-full bg-signal-soft text-signal"><Icon name="pin" /></span>
            <div className="min-w-0 flex-1"><p className="font-semibold">See shops near you</p><p className="text-sm text-muted">Add a {country === "GB" ? "postcode" : "ZIP code"} or share your location from the {country === "GB" ? "postcode" : "ZIP"} button at the top. It&apos;s optional, and stays on this device.</p></div>
          </div>
        )}
        <ShopRow title="Featured retailers" shops={sections.featured} country={country} />
        <ShopRow title="Popular fashion websites" subtitle="Most visited from STYLEFIND in the last 30 days" shops={sections.popular} country={country} />
        <ShopRow title="Next-day delivery" subtitle="Retailers who have confirmed next-day delivery to your country" shops={sections.fast} country={country} href="/search?q=new+in&delivery=next_day" />
        <ShopRow title="Online-only brands" shops={sections.online} country={country} href="/search?q=new+in&type=online" />
        <ShopRow title="Shops with a website and a store" shops={sections.hybrid} country={country} href="/search?q=new+in&type=hybrid" />
        <ShopRow title="Recently added" shops={sections.recent} country={country} />

        <section className="mt-20 rounded-[var(--radius-lg)] border border-line bg-card p-6 md:p-10" aria-labelledby="promise">
          <p className="eyebrow">Honest by design</p>
          <h2 id="promise" className="display mt-2 text-4xl md:text-5xl">Shopping without the tricks.</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-4 text-sm md:grid-cols-2">
            {[
              ["No fake countdowns or “only 2 left” pressure", "We show stock exactly as the retailer reports it, with the time it was last updated."],
              ["No hidden costs", "Delivery is added to the price from the retailer's confirmed rates, or we tell you it's unknown."],
              ["Buy from the real shop", "Your order, returns and guarantees are with the retailer, not a middleman."],
              ["Every shop is verified", "Retailers prove they own their website before they can appear."],
              ["Paid placements are labelled", "At most one sponsored shop per search, and it must match what you asked for."],
              ["Your data stays with you", "Saved items, sizes and history live on your device. No tracking cookies."],
            ].map(([t, d]) => <li key={t} className="flex gap-3"><Icon name="check" size={18} className="mt-0.5 shrink-0 text-moss" /><span><strong>{t}</strong><span className="block text-muted">{d}</span></span></li>)}
          </ul>
        </section>

        <section className="mt-20 grid gap-4 md:grid-cols-3">
          {[
            ["search", "Describe it your way", "“Men’s oversized white t-shirt, size L, under £30” works. So does “waterproof jacket available tomorrow”."],
            ["shield", "Only real, verified shops", "Every retailer proves they own their website. Prices and stock come from their own catalogue, with the time of the last update."],
            ["external", "Buy on their site", "We don’t run a checkout. You buy directly from the retailer, with their returns and their customer service."],
          ].map(([icon, t, d]) => (
            <div key={t} className="card p-6"><Icon name={icon as "search"} size={22} className="text-signal" /><h3 className="mt-4 text-lg font-semibold">{t}</h3><p className="mt-1.5 text-sm text-muted">{d}</p></div>
          ))}
        </section>
        <InstallPrompt />
      </div>
    </>
  );
}
