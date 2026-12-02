"use client";
/* "My sizes": saved in a cookie on this device so results can show "your size in stock". */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./Icon";
import { setCookie } from "./Prefs";
import type { FitProfile } from "@/lib/fit";

const TOPS = ["XXS", "XS", "S", "M", "L", "XL", "XXL"];
export function FitButton({ fit, country, compact = false }: { fit: FitProfile | null; country: "GB" | "US"; compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<FitProfile>(fit ?? {});
  const set = (k: keyof FitProfile, v: string) => setF((o) => ({ ...o, [k]: v || undefined }));
  const save = (clear = false) => {
    setCookie("sf_sizes", clear ? "" : JSON.stringify(f), clear ? 0 : 60 * 60 * 24 * 365);
    if (clear) setF({});
    setOpen(false); router.refresh();
  };
  const summary = fit ? [fit.top, fit.waist && `W${fit.waist}`, fit.dress, fit.shoe && `${country === "GB" ? "UK" : "US"} ${fit.shoe}`].filter(Boolean).join(" · ") : null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`chip ${fit ? "border-moss/40 text-moss" : ""}`}>
        <Icon name="ruler" size={15} />{summary ? (compact ? "My sizes" : `My sizes: ${summary}`) : "Add my sizes"}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center" role="dialog" aria-modal="true" aria-label="My sizes">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="fade-up relative w-full max-w-md rounded-t-3xl bg-card p-6 sm:rounded-3xl" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }}>
            <h2 className="display text-3xl">My sizes</h2>
            <p className="mt-1 text-sm text-muted">We&apos;ll highlight items where the retailer reports <strong>your size in stock</strong>. Saved only on this device.</p>
            <div className="mt-5 grid gap-4">
              <fieldset><legend className="label mb-2">Tops & outerwear</legend>
                <div className="flex flex-wrap gap-1.5">{TOPS.map((t) => <button type="button" key={t} aria-pressed={f.top === t} onClick={() => set("top", f.top === t ? "" : t)} className={`chip ${f.top === t ? "chip-active" : ""}`}>{t}</button>)}</div></fieldset>
              <div className="grid grid-cols-3 gap-3">
                <label className="field"><span className="label">Waist</span><input className="input" inputMode="numeric" maxLength={4} value={f.waist ?? ""} onChange={(e) => set("waist", e.target.value.toUpperCase())} placeholder="32" /></label>
                <label className="field"><span className="label">Dress</span><input className="input" inputMode="numeric" maxLength={4} value={f.dress ?? ""} onChange={(e) => set("dress", e.target.value.toUpperCase())} placeholder={country === "GB" ? "12" : "8"} /></label>
                <label className="field"><span className="label">Shoe ({country === "GB" ? "UK" : "US"})</span><input className="input" inputMode="decimal" maxLength={4} value={f.shoe ?? ""} onChange={(e) => set("shoe", e.target.value)} placeholder="9" /></label>
              </div>
              <label className="field"><span className="label">Kids&apos; size (optional)</span><input className="input" maxLength={8} value={f.kids ?? ""} onChange={(e) => set("kids", e.target.value.toUpperCase())} placeholder="6-7Y" /></label>
            </div>
            <div className="mt-6 flex gap-2"><button className="btn btn-primary flex-1" onClick={() => save()}>Save sizes</button>{fit && <button className="btn btn-ghost" onClick={() => save(true)}>Clear</button>}</div>
          </div>
        </div>
      )}
    </>
  );
}
