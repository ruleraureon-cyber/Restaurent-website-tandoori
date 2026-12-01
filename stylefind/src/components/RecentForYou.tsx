"use client";
/* Personalisation without tracking: built only from searches stored on this device. */
import { useEffect, useState } from "react";
import Link from "next/link";

export function RecentForYou() {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => { try { setItems(JSON.parse(localStorage.getItem("sf_recent") ?? "[]").slice(0, 6)); } catch {} }, []);
  if (!items.length) return null;
  return (
    <section className="mt-10">
      <div className="flex items-center justify-between"><h2 className="eyebrow">Pick up where you left off</h2>
        <button className="text-xs text-muted hover:text-ink" onClick={() => { try { localStorage.removeItem("sf_recent"); } catch {} setItems([]); }}>Clear history</button></div>
      <div className="mt-3 flex flex-wrap gap-2">{items.map((s) => <Link key={s} href={`/search?q=${encodeURIComponent(s)}`} className="chip">{s}</Link>)}</div>
    </section>
  );
}
