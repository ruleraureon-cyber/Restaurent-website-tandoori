"use client";
import { useState } from "react";

export function ReportListing({ merchantId, productId }: { merchantId?: string; productId?: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");
  if (state === "done") return <p className="text-xs text-moss">Thanks, our team will review this report.</p>;
  return (
    <div className="text-xs">
      {!open ? <button className="text-muted underline underline-offset-4 hover:text-ink" onClick={() => setOpen(true)}>Report a problem with this listing</button> : (
        <form className="card grid gap-2 p-4" onSubmit={async (e) => {
          e.preventDefault(); setState("busy");
          const f = new FormData(e.currentTarget);
          const r = await fetch("/api/v1/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ merchantId, productId, reason: f.get("reason"), details: f.get("details") }) });
          if (r.ok) setState("done"); else { setState("error"); setMsg((await r.json()).error ?? "Could not send"); }
        }}>
          <label className="label" htmlFor="rr">What&apos;s wrong?</label>
          <select id="rr" name="reason" className="input h-9" required defaultValue="">
            <option value="" disabled>Choose a reason</option>
            <option value="wrong_price">Wrong price or stock</option><option value="broken_link">Link doesn&apos;t work</option><option value="misleading">Misleading information</option>
            <option value="counterfeit">Possible counterfeit</option><option value="scam">Looks like a scam</option><option value="offensive">Offensive content</option><option value="other">Other</option>
          </select>
          <textarea name="details" className="input" maxLength={2000} placeholder="Details (optional). Please don't include personal information." />
          <div className="flex gap-2"><button className="btn btn-primary btn-sm" disabled={state === "busy"}>Send report</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button></div>
          {state === "error" && <p role="alert" className="text-danger">{msg}</p>}
        </form>
      )}
    </div>
  );
}
