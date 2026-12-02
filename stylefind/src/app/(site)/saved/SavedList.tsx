"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { readSaved, removeSaved, type SavedItem } from "@/components/Saved";
import { Icon } from "@/components/Icon";

const money = (m: number, c: string) => new Intl.NumberFormat(c === "GBP" ? "en-GB" : "en-US", { style: "currency", currency: c }).format(m / 100);

export function SavedList() {
  const [saved, setSaved] = useState<SavedItem[] | null>(null);
  const [live, setLive] = useState<Record<string, any>>({});
  useEffect(() => {
    const s = readSaved(); setSaved(s);
    if (s.length) fetch(`/api/v1/products?ids=${s.map((x) => x.id).join(",")}`).then((r) => r.json()).then((d) => setLive(Object.fromEntries(d.products.map((p: any) => [p.id, p])))).catch(() => {});
  }, []);
  if (saved === null) return <div className="skeleton mt-6 h-40" />;
  if (!saved.length) return (
    <div className="card mt-6 p-8 text-center"><p className="font-semibold">Nothing saved yet</p><p className="mt-1 text-sm text-muted">Tap the heart on any product to save it and watch its price.</p><Link href="/" className="btn btn-primary mt-5">Start discovering</Link></div>
  );
  const drops = saved.filter((s) => live[s.id] && live[s.id].currency === s.currency && live[s.id].price_minor < s.priceMinor);
  return (
    <>
      {drops.length > 0 && <p className="mt-6 rounded-2xl bg-moss-soft px-4 py-3 text-sm font-medium text-moss"><Icon name="trendDown" size={15} className="mr-1 inline" />{drops.length} saved item{drops.length > 1 ? "s have" : " has"} dropped in price since you saved {drops.length > 1 ? "them" : "it"}.</p>}
      <ul className="mt-6 grid gap-3">
        {saved.map((s) => {
          const p = live[s.id];
          const diff = p && p.currency === s.currency ? p.price_minor - s.priceMinor : 0;
          return (
            <li key={s.id} className="card flex items-center gap-4 p-3">
              <Link href={`/p/${s.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                <span className="size-20 shrink-0 overflow-hidden rounded-xl border border-line bg-paper-2">{p?.image_url && <img src={p.image_url} alt="" className="size-full object-cover" />}</span>
                <span className="min-w-0">
                  <span className="line-clamp-2 font-medium">{p?.title ?? s.title}</span>
                  <span className="block text-xs text-muted">{p ? p.business_name : "No longer listed"}</span>
                  {p && <span className="mt-1 block text-sm"><strong>{money(p.price_minor, p.currency)}</strong>
                    {diff < 0 && <span className="badge badge-moss ml-2">↓ {money(-diff, p.currency)} since saved</span>}
                    {diff > 0 && <span className="ml-2 text-xs text-muted">was {money(s.priceMinor, s.currency)}</span>}
                    {p.in_stock === false && <span className="ml-2 text-xs text-danger">Out of stock</span>}</span>}
                </span>
              </Link>
              <button className="btn btn-ghost btn-sm" onClick={() => { removeSaved(s.id); setSaved(readSaved()); }} aria-label={`Remove ${s.title}`}>Remove</button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
