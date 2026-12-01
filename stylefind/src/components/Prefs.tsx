"use client";
/* Country switch and location picker. Location is never required: manual postcode/ZIP works without permission. */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";

type Country = "GB" | "US";
const YEAR = 60 * 60 * 24 * 365;

export function setCookie(name: string, value: string, maxAge = YEAR) {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

export function CountrySwitch({ country, compact = false }: { country: Country; compact?: boolean }) {
  const router = useRouter();
  const choose = (c: Country) => {
    if (c === country) return;
    setCookie("sf_country", c);
    setCookie("sf_loc", "", 0); // a location belongs to one country
    router.refresh();
  };
  return (
    <div role="group" aria-label="Country" className={`inline-flex rounded-full border border-line bg-card p-0.5 ${compact ? "text-xs" : "text-[13px]"}`}>
      {(["GB", "US"] as Country[]).map((c) => (
        <button key={c} type="button" onClick={() => choose(c)} aria-pressed={c === country}
          className={`rounded-full px-3 py-1 font-semibold transition-colors ${c === country ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}>
          {c === "GB" ? "UK" : "USA"}
        </button>
      ))}
    </div>
  );
}

export function LocationPicker({ country, label, align = "left" }: { country: Country; label: string | null; align?: "left" | "right" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const save = (lat: number, lng: number, lbl: string, area: string | null, c: Country = country) => {
    if (c !== country) setCookie("sf_country", c);
    setCookie("sf_loc", JSON.stringify({ lat: Math.round(lat * 1000) / 1000, lng: Math.round(lng * 1000) / 1000, label: lbl, area, c }), 60 * 60 * 24 * 30);
    setOpen(false);
    router.refresh();
  };

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null); setBusy(true);
    try {
      const r = await fetch(`/api/v1/geocode?country=${country}&q=${encodeURIComponent(value)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Location not found");
      save(d.lat, d.lng, d.label, d.postalArea);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const useDevice = () => {
    setErr(null);
    if (!("geolocation" in navigator)) { setErr("Your browser cannot share location. Enter a code instead."); return; }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const r = await fetch(`/api/v1/geocode/reverse?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Outside the UK and USA");
        save(pos.coords.latitude, pos.coords.longitude, "Your location", null, d.country);
      } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
    }, (e) => { setBusy(false); setErr(e.code === 1 ? "Location permission was declined. You can enter a code instead." : "Could not get your location."); },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="chip max-w-[220px]" aria-expanded={open} aria-haspopup="dialog">
        <Icon name="pin" size={15} />
        <span className="truncate">{label ?? (country === "GB" ? "Add postcode" : "Add ZIP code")}</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Set your location"
          className={`fade-up absolute z-50 mt-2 w-[min(92vw,340px)] rounded-2xl border border-line bg-card p-4 shadow-[var(--shadow-2)] ${align === "right" ? "right-0" : "left-0"}`}>
          <p className="text-sm font-semibold">Where are you shopping from?</p>
          <p className="hint mt-1">Used to show nearby shops and delivery that reaches you. Stored only on this device.</p>
          <form onSubmit={lookup} className="mt-3 flex gap-2">
            <label className="sr-only" htmlFor="loc-input">{country === "GB" ? "Postcode" : "ZIP code"}</label>
            <input id="loc-input" className="input h-10" value={value} onChange={(e) => setValue(e.target.value)} placeholder={country === "GB" ? "e.g. M1 1AE or SW1" : "e.g. 10012"} autoComplete="postal-code" required maxLength={12} />
            <button className="btn btn-primary btn-sm h-10" disabled={busy}>{busy ? "…" : "Set"}</button>
          </form>
          <button type="button" onClick={useDevice} disabled={busy} className="btn btn-ghost btn-sm mt-2 w-full"><Icon name="locate" size={15} /> Use my current location</button>
          {label && <button type="button" className="btn-link mt-3 text-xs" onClick={() => { setCookie("sf_loc", "", 0); setOpen(false); router.refresh(); }}>Clear location</button>}
          {err && <p role="alert" className="mt-2 text-xs text-danger">{err}</p>}
        </div>
      )}
    </div>
  );
}
