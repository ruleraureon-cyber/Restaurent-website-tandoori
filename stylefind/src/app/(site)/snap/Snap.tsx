"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";

/** Downscale on the device before upload: faster, cheaper, and strips EXIF location data. */
async function prepare(file: File): Promise<{ base64: string; preview: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.85);
  return { base64: url.split(",")[1], preview: url };
}

export function Snap({ enabled }: { enabled: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [items, setItems] = useState<{ query: string; label: string; gender?: string | null }[] | null>(null);
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setErr(null); setItems(null);
    if (!f.type.startsWith("image/")) { setErr("Please choose a photo."); return; }
    setBusy(true);
    try {
      const { base64, preview } = await prepare(f);
      setPreview(preview);
      const r = await fetch("/api/v1/visual-search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ image: base64, mediaType: "image/jpeg" }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Something went wrong");
      if (!d.items.length) setErr(d.note ?? "No clothing found in that photo.");
      setItems(d.items);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const q = (i: { query: string; gender?: string | null }) => `/search?q=${encodeURIComponent(i.gender && i.gender !== "unisex" ? `${i.gender === "kids" ? "kids" : i.gender + "'s"} ${i.query}` : i.query)}&src=snap`;
  return (
    <div className="mt-8">
      {!enabled && <p className="mb-4 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber">Photo search needs the AI service, which isn&apos;t configured on this environment yet. You can still <Link href="/search" className="btn-link">describe it in words</Link>.</p>}
      <input ref={input} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} aria-label="Photo of clothing" disabled={!enabled || busy} />
      <button type="button" onClick={() => input.current?.click()} disabled={!enabled || busy}
        className="group relative grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-[var(--radius-lg)] border-2 border-dashed border-line-strong bg-card transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-60">
        {preview ? <img src={preview} alt="Your photo" className="absolute inset-0 size-full object-cover" /> : null}
        <span className={`relative grid place-items-center gap-3 rounded-2xl px-6 py-5 text-center ${preview ? "bg-card/85 backdrop-blur" : ""}`}>
          <span className="grid size-14 place-items-center rounded-full bg-signal text-white"><Icon name="camera" size={26} /></span>
          <span className="font-semibold">{busy ? "Looking at your photo…" : preview ? "Try another photo" : "Take or upload a photo"}</span>
          {busy && <span className="h-1 w-32 overflow-hidden rounded bg-line"><span className="block h-full w-1/2 animate-[shimmer_1s_linear_infinite] bg-signal" /></span>}
        </span>
      </button>
      {err && <p role="alert" className="mt-4 text-sm text-danger">{err}</p>}
      {items && items.length > 0 && (
        <div className="mt-6">
          <p className="label">We spotted:</p>
          <ul className="mt-2 grid gap-2">
            {items.map((i) => (
              <li key={i.query}><Link href={q(i)} className="card card-hover flex items-center gap-3 p-4"><Icon name="search" className="text-signal" /><span className="flex-1"><strong>{i.label}</strong><span className="block text-xs text-muted">Search: “{i.query}”</span></span><Icon name="chevron" /></Link></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
