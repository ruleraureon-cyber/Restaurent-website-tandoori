import type { Metadata } from "next";
import Link from "next/link";
import { getPrefs } from "@/lib/prefs";
import { search } from "@/lib/search/engine";
import { requestFromParams } from "@/lib/search/request";
import { trendingSearches } from "@/lib/home";
import { SearchBar } from "@/components/SearchBar";
import { Filters, SortSelect } from "@/components/Filters";
import { ResultCard } from "@/components/Results";
import { Icon } from "@/components/Icon";
import { FitButton } from "@/components/FitProfile";

type SP = Promise<Record<string, string | string[] | undefined>>;
const toParams = (o: Record<string, string | string[] | undefined>) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) (Array.isArray(v) ? v : v != null ? [v] : []).forEach((x) => p.append(k, x));
  return p;
};

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const q = toParams(await searchParams).get("q");
  return { title: q ? `${q} — shops and products` : "Search", robots: { index: !!q, follow: true } };
}

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = toParams(await searchParams);
  const { country, location, fit } = await getPrefs();
  const req = requestFromParams(sp, country, location ? { lat: location.lat, lng: location.lng, postalArea: location.area, label: location.label } : null);
  const trending = await trendingSearches(country);

  if (!req.query && !req.filters?.categories?.length && !req.filters?.gender) {
    return (
      <div className="wrap py-10">
        <h1 className="display text-5xl">Search</h1>
        <div className="mt-6 max-w-2xl"><SearchBar trending={trending} autoFocus country={country} /></div>
        <p className="mt-6 text-sm text-muted">Describe what you want in your own words: colour, size, budget, “near me”, “available tomorrow”.</p>
      </div>
    );
  }
  const res = await search({ ...req, fit, query: req.query || (req.filters?.categories?.[0] ?? req.filters?.gender ?? "") });
  const sortValue = req.sort ?? (res.location && (res.parsed.nearMe || res.parsed.place) ? "nearest" : "relevance");
  const pages = Math.ceil(res.total / res.pageSize);
  const pageHref = (n: number) => { const p = new URLSearchParams(sp); p.set("page", String(n)); return `/search?${p}`; };

  return (
    <div className="wrap py-6 md:py-8">
      <div className="max-w-3xl"><SearchBar initial={req.query} size="md" trending={trending} country={country} /></div>

      <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="What we understood">
        {res.parsed.understood.length > 0 && <span className="text-xs text-muted">Understood:</span>}
        {res.parsed.understood.map((u) => <span key={u} className="badge badge-neutral">{u}</span>)}
        {res.aiAssisted && <span className="badge badge-sponsor"><Icon name="sparkle" size={12} />AI-interpreted</span>}
        {res.location && <span className="badge badge-neutral"><Icon name="pin" size={12} />{res.location.label ?? "Your location"}</span>}
        {sp.get("src") === "snap" && <span className="badge badge-sponsor"><Icon name="camera" size={12} />From your photo</span>}
        {(sp.get("today") === "1" || res.parsed.delivery?.maxDays === 0) && <span className="badge bg-ink text-paper"><Icon name="bolt" size={12} />Ready today: open shops nearby with it in stock, or same-day delivery</span>}
      </div>
      {res.notes.map((n) => <p key={n} className="mt-3 rounded-xl bg-amber-soft px-4 py-2.5 text-sm text-amber">{n}</p>)}

      <div className="mt-6 grid gap-8 lg:grid-cols-[240px_1fr]">
        <Filters facets={res.facets} country={country} hasFit={!!fit} />
        <section aria-live="polite" aria-busy="false">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-sm text-muted">
              <strong className="text-ink">{res.total} {res.total === 1 ? "retailer" : "retailers"}</strong> for “{req.query}” in {country === "GB" ? "the UK" : "the USA"}
              <span className="ml-2 text-xs">({res.tookMs} ms)</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2"><FitButton fit={fit} country={country} compact /><SortSelect value={sortValue} /></div>
          </div>

          {res.sponsored.length > 0 && (
            <div className="mb-6 grid gap-2">
              <p className="eyebrow">Sponsored <span className="normal-case tracking-normal">· paid placement, also matches your search</span></p>
              {res.sponsored.map((r) => <ResultCard key={`s-${r.id}`} r={r} country={country} searchEventId={res.searchEventId} query={req.query} />)}
            </div>
          )}

          {res.total === 0 ? (
            <div className="card p-8 text-center">
              <h2 className="display text-3xl">No matching retailers yet</h2>
              <p className="mx-auto mt-3 max-w-md text-sm text-muted">
                None of the retailers we currently index list products that match all of that{res.parsed.brands.length || res.parsed.termGroups.some((g) => g.length === 1) ? ". We only show brands and products that retailers have connected to STYLEFIND" : ""}. We won&apos;t show made-up results.
              </p>
              {res.suggestions.length > 0 && (
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <span className="w-full text-xs text-muted">Try a broader search:</span>
                  {res.suggestions.map((s) => <Link key={s} href={`/search?q=${encodeURIComponent(s)}`} className="chip">{s}</Link>)}
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-4">
              {res.results.map((r, i) => <ResultCard key={r.id} r={r} country={country} searchEventId={res.searchEventId} query={req.query} index={i} />)}
            </div>
          )}

          {res.total > 0 && res.suggestions.length > 0 && (
            <div className="mt-6 flex flex-wrap items-center gap-2"><span className="text-xs text-muted">Refine:</span>{res.suggestions.map((s) => <Link key={s} href={`/search?q=${encodeURIComponent(s)}`} className="chip">{s}</Link>)}</div>
          )}
          {pages > 1 && (
            <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-2">
              {res.page > 1 && <Link className="btn btn-ghost btn-sm" href={pageHref(res.page - 1)}>Previous</Link>}
              <span className="text-sm text-muted">Page {res.page} of {pages}</span>
              {res.page < pages && <Link className="btn btn-ghost btn-sm" href={pageHref(res.page + 1)}>Next</Link>}
            </nav>
          )}
          <p className="mt-8 text-xs text-muted">Results are ranked by relevance to your search, distance (when you share a location) and product information quality. Sponsored placements are labelled and limited to one per search. <Link href="/about#ranking" className="btn-link">More about ranking</Link></p>
        </section>
      </div>
    </div>
  );
}
