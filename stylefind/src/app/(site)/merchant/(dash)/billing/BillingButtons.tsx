"use client";
import { useState } from "react";
export function BillingButtons({ mode, plan, disabled }: { mode: "checkout" | "portal"; plan?: "standard" | "premium"; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div>
      <button className="btn btn-primary btn-sm" disabled={busy || disabled} onClick={async () => {
        setBusy(true); setErr(null);
        const r = await fetch(`/api/merchant/billing/${mode}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(plan ? { plan } : {}) });
        const d = await r.json();
        if (r.ok && d.url) location.href = d.url; else { setErr(d.error ?? "Failed"); setBusy(false); }
      }}>{mode === "checkout" ? `Choose ${plan}` : "Manage billing"}</button>
      {err && <p className="mt-2 text-xs text-danger">{err}</p>}
    </div>
  );
}
