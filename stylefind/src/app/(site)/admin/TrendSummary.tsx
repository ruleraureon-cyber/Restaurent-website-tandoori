"use client";
import { useState } from "react";
export function TrendSummary() {
  const [text, setText] = useState<string | null>(null); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  return (
    <section className="card p-5">
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">AI trend summary</h2>
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={async () => { setBusy(true); setErr(null); const r = await fetch("/api/admin/trends", { method: "POST" }); const d = await r.json(); setBusy(false); if (r.ok) setText(d.text); else setErr(d.error); }}>{busy ? "Summarising…" : "Summarise last 30 days"}</button></div>
      {text && <p className="mt-3 whitespace-pre-wrap text-sm">{text}</p>}{err && <p className="mt-3 text-sm text-amber">{err}</p>}
    </section>
  );
}
