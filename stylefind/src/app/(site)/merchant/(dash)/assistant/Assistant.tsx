"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function Assistant({ enabled, currentDescription, profile }: { enabled: boolean; currentDescription: string; profile: Record<string, unknown> }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const call = async (mode: "ask" | "draft_description", text: string) => {
    setBusy(true); setErr(null);
    const r = await fetch("/api/merchant/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode, text }) });
    const d = await r.json(); setBusy(false);
    if (!r.ok) { setErr(d.error); return; }
    if (mode === "ask") setAnswer(d.text); else setDraft(d.text);
  };
  return (
    <section className="card p-6">
      <h2 className="text-lg font-semibold">Ask the assistant</h2>
      <p className="mt-1 text-sm text-muted">Answers questions about your listing and analytics using only your data, and drafts text for you to review. It never changes anything without your confirmation.</p>
      {!enabled && <p className="mt-3 rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber">The AI assistant isn&apos;t configured on this environment.</p>}
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); call("ask", q); }}>
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Why is my click-through rate low?" disabled={!enabled} maxLength={1000} />
        <button className="btn btn-primary" disabled={!enabled || busy || !q.trim()}>{busy ? "…" : "Ask"}</button>
      </form>
      {answer && <div className="mt-4 whitespace-pre-wrap rounded-xl bg-paper-2 p-4 text-sm">{answer}</div>}
      <div className="mt-6 border-t border-line pt-5">
        <p className="font-semibold">Draft a better shop description</p>
        <button className="btn btn-ghost btn-sm mt-2" disabled={!enabled || busy} onClick={() => call("draft_description", "")}>Draft description</button>
        {draft && (
          <div className="mt-4 grid gap-3">
            <div className="grid gap-2 text-sm md:grid-cols-2"><div><p className="label">Current</p><p className="mt-1 rounded-xl bg-paper-2 p-3">{currentDescription || "(empty)"}</p></div><div><p className="label">Proposed</p><textarea className="input mt-1" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} /></div></div>
            <div className="flex gap-2">
              <button className="btn btn-primary btn-sm" onClick={async () => {
                if (!confirm("Replace your public description with this text?")) return;
                const r = await fetch("/api/merchant/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...profile, description: draft }) });
                if (r.ok) { setDraft(null); router.refresh(); } else setErr((await r.json()).error);
              }}>Apply to my profile</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setDraft(null)}>Discard</button>
            </div>
          </div>
        )}
      </div>
      {err && <p role="alert" className="mt-3 text-sm text-danger">{err}</p>}
    </section>
  );
}
