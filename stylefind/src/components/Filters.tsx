"use client";
/* Filter + sort controls; state lives in the URL so results are shareable and SEO-friendly. */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";

type Facets = { brands: { name: string; count: number }[]; colours: { name: string; count: number }[]; sizes: { name: string; count: number }[]; merchantTypes: Record<string, number> };

export const SORTS: [string, string][] = [["relevance", "Most relevant"], ["nearest", "Nearest shop"], ["fastest_delivery", "Fastest verified delivery"], ["lowest_price", "Lowest price"], ["lowest_delivered", "Lowest price delivered"], ["highest_rating", "Highest verified rating"], ["recent", "Recently added"]];

export function SortSelect({ value }: { value: string }) {
  const router = useRouter(); const sp = useSearchParams(); const path = usePathname();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted">Sort</span>
      <select className="input h-9 w-auto rounded-full py-0 text-sm" value={value} onChange={(e) => { const n = new URLSearchParams(sp); n.set("sort", e.target.value); n.delete("page"); router.push(`${path}?${n}`); }}>
        {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}

export function Filters({ facets, country, hasFit = false }: { facets: Facets; country: "GB" | "US"; hasFit?: boolean }) {
  const router = useRouter(); const sp = useSearchParams(); const path = usePathname();
  const [open, setOpen] = useState(false);
  const cur = (k: string) => sp.getAll(k);
  /** href that toggles a value: chips are real links, so they work before hydration and without JS. */
  const set = (k: string, v: string | null, multi = false) => {
    const n = new URLSearchParams(sp);
    if (multi && v) { const all = n.getAll(k); n.delete(k); (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]).forEach((x) => n.append(k, x)); }
    else if (v == null || v === "" || n.get(k) === v) n.delete(k); else n.set(k, v);
    n.delete("page");
    return `${path}?${n}`;
  };
  const sym = country === "GB" ? "£" : "$";
  const activeCount = ["today", "mysize", "type", "gender", "cat", "brand", "colour", "size", "min", "max", "delivery", "stock"].reduce((n, k) => n + sp.getAll(k).length, 0);

  const body = (
    <div className="grid gap-6">
      <Group title="Get it">
        <Toggle on={sp.get("today") === "1"} href={set("today", "1")} label="⚡ Ready today" />
        {hasFit && <Toggle on={sp.get("mysize") === "1"} href={set("mysize", "1")} label="My size in stock" />}
      </Group>
      <Group title="Shop type">
        {[["physical", "Physical stores"], ["online", "Online only"], ["hybrid", "Physical + online"]].map(([v, l]) => (
          <Toggle key={v} on={cur("type").includes(v)} href={set("type", v, true)} label={l} count={facets.merchantTypes[v]} />
        ))}
      </Group>
      <Group title="Department">
        {[["men", "Men's"], ["women", "Women's"], ["kids", "Kids"]].map(([v, l]) => <Toggle key={v} on={sp.get("gender") === v} href={set("gender", v)} label={l} />)}
        {[["shoes", "Shoes"], ["accessories", "Accessories"]].map(([v, l]) => <Toggle key={v} on={cur("cat").includes(v)} href={set("cat", v, true)} label={l} />)}
      </Group>
      <Group title="Delivery & collection">
        <Toggle on={sp.get("delivery") === "any_verified"} href={set("delivery", "any_verified")} label="Verified delivery to you" />
        <Toggle on={sp.get("delivery") === "next_day"} href={set("delivery", "next_day")} label="Next-day delivery" />
        <Toggle on={sp.get("delivery") === "collection"} href={set("delivery", "collection")} label="Store collection" />
        <Toggle on={sp.get("stock") === "1"} href={set("stock", "1")} label="In stock (per retailer feed)" />
      </Group>
      <Group title={`Price (${sym})`}>
        <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const n = new URLSearchParams(sp);
          for (const k of ["min", "max"]) { const v = String(f.get(k) ?? "").trim(); if (v) n.set(k, v); else n.delete(k); } n.delete("page"); router.push(`${path}?${n}`, { scroll: false }); }}>
          <input name="min" inputMode="decimal" defaultValue={sp.get("min") ?? ""} placeholder="Min" aria-label="Minimum price" className="input h-9 w-20" />
          <span className="text-muted">–</span>
          <input name="max" inputMode="decimal" defaultValue={sp.get("max") ?? ""} placeholder="Max" aria-label="Maximum price" className="input h-9 w-20" />
          <button className="btn btn-ghost btn-sm">Apply</button>
        </form>
      </Group>
      {facets.colours.length > 0 && <Group title="Colour">{facets.colours.map((c) => <Toggle key={c.name} on={sp.get("colour") === c.name} href={set("colour", c.name)} label={c.name[0].toUpperCase() + c.name.slice(1)} count={c.count} />)}</Group>}
      {facets.sizes.length > 0 && <Group title="Size">{facets.sizes.map((c) => <Toggle key={c.name} on={sp.get("size") === c.name} href={set("size", c.name)} label={c.name} />)}</Group>}
      {facets.brands.length > 0 && <Group title="Brand">{facets.brands.map((c) => <Toggle key={c.name} on={sp.get("brand") === c.name} href={set("brand", c.name)} label={c.name} count={c.count} />)}</Group>}
      {activeCount > 0 && <button className="btn-link text-sm" onClick={() => { const n = new URLSearchParams(); if (sp.get("q")) n.set("q", sp.get("q")!); router.push(`${path}?${n}`); }}>Clear all filters</button>}
    </div>
  );
  return (
    <>
      <button className="chip lg:hidden" onClick={() => setOpen(true)}><Icon name="filter" size={15} /> Filters{activeCount ? ` (${activeCount})` : ""}</button>
      <aside className="hidden lg:block" aria-label="Filters">{body}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="fade-up absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-card p-5" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 20px)" }}>
            <div className="mb-4 flex items-center justify-between"><p className="text-lg font-semibold">Filters</p><button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Done</button></div>
            {body}
          </div>
        </div>
      )}
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <fieldset><legend className="eyebrow mb-2">{title}</legend><div className="flex flex-wrap gap-1.5">{children}</div></fieldset>;
}
function Toggle({ on, href, label, count }: { on: boolean; href: string; label: string; count?: number }) {
  return <Link href={href} scroll={false} prefetch={false} role="button" aria-pressed={on} className={`chip ${on ? "chip-active" : ""}`}>{on && <Icon name="check" size={13} />}{label}{count != null && <span className="text-[11px] opacity-60">{count}</span>}</Link>;
}
