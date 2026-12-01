"use client";
/* Search input with instant suggestions: recent searches (this device only), vocabulary completions, trending. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

const COMPLETIONS = [
  "black trousers", "men's oversized white t-shirts", "women's winter jackets", "trainers size 9", "black leather jackets under £100",
  "waterproof jackets available tomorrow", "affordable clothing stores near me", "luxury fashion brands in new york", "children's clothes under £25",
  "linen shirt", "wool coat", "chelsea boots", "puffer jacket", "midi dress", "running trainers", "wide-leg jeans", "hoodie", "kids raincoat",
  "silk dress", "navy suit", "gym leggings", "denim jacket", "cashmere jumper", "swim shorts", "tote bag", "beanie",
];

function recent(): string[] { try { return JSON.parse(localStorage.getItem("sf_recent") ?? "[]"); } catch { return []; } }
export function remember(q: string) {
  try { localStorage.setItem("sf_recent", JSON.stringify([q, ...recent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8))); } catch {}
}

export function SearchBar({ initial = "", size = "lg", trending = [], autoFocus = false, country = "GB" }: { initial?: string; size?: "lg" | "md"; trending?: string[]; autoFocus?: boolean; country?: "GB" | "US" }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [mine, setMine] = useState<string[]>([]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setMine(recent()), [open]);
  useEffect(() => setQ(initial), [initial]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const items = useMemo(() => {
    const t = q.trim().toLowerCase();
    const loc = (s: string) => (country === "US" ? s.replace(/£/g, "$").replace("trousers", "pants").replace("trainers", "sneakers") : s);
    if (!t) return [...mine.map((s) => ({ s, kind: "recent" as const })), ...trending.slice(0, 6).map((s) => ({ s, kind: "trending" as const }))].slice(0, 9);
    const pool = [...new Set([...mine, ...trending, ...COMPLETIONS.map(loc)])];
    return pool.filter((s) => s.toLowerCase().includes(t) && s.toLowerCase() !== t).slice(0, 7).map((s) => ({ s, kind: mine.includes(s) ? ("recent" as const) : ("suggest" as const) }));
  }, [q, mine, trending, country]);

  const go = (value: string) => {
    const v = value.trim();
    if (!v) return;
    remember(v);
    setOpen(false);
    router.push(`/search?q=${encodeURIComponent(v)}`);
  };

  return (
    <div ref={box} className="relative w-full">
      <form role="search" onSubmit={(e) => { e.preventDefault(); go(active >= 0 && items[active] ? items[active].s : q); }}
        className={`group flex items-center gap-2 rounded-full border border-line-strong bg-card pl-5 pr-1.5 shadow-[var(--shadow-1)] transition-[box-shadow,border-color] focus-within:border-ink focus-within:shadow-[0_0_0_5px_var(--ring)] ${size === "lg" ? "h-16" : "h-12"}`}>
        <Icon name="search" size={size === "lg" ? 22 : 18} className="shrink-0 text-muted" />
        <label htmlFor="sf-q" className="sr-only">Search for clothing</label>
        <input id="sf-q" value={q} autoFocus={autoFocus} autoComplete="off" enterKeyHint="search" maxLength={200}
          role="combobox" aria-expanded={open && items.length > 0} aria-controls="sf-suggest" aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `sf-opt-${active}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }} onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, items.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
            else if (e.key === "Escape") setOpen(false);
          }}
          placeholder={country === "US" ? "Try “black leather jacket under $150”" : "Try “black trousers” or “waterproof jacket near me”"}
          className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted ${size === "lg" ? "text-[17px]" : "text-[15px]"}`} />
        {q && <button type="button" aria-label="Clear" onClick={() => { setQ(""); setOpen(true); }} className="rounded-full p-2 text-muted hover:text-ink"><Icon name="x" size={16} /></button>}
        <button className={`btn btn-signal ${size === "lg" ? "h-12 px-6" : "h-9 px-4"}`}>Search</button>
      </form>
      {open && items.length > 0 && (
        <ul id="sf-suggest" role="listbox" className="fade-up absolute inset-x-0 z-30 mt-2 overflow-hidden rounded-2xl border border-line bg-card py-1.5 shadow-[var(--shadow-2)]">
          {items.map((it, i) => (
            <li key={it.kind + it.s} id={`sf-opt-${i}`} role="option" aria-selected={i === active}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(it.s)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] ${i === active ? "bg-paper-2" : "hover:bg-paper-2"}`}>
                <Icon name={it.kind === "recent" ? "clock" : it.kind === "trending" ? "sparkle" : "search"} size={16} className="text-muted" />
                <span className="flex-1">{it.s}</span>
                {it.kind === "trending" && <span className="text-[11px] font-semibold text-muted">Trending</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
