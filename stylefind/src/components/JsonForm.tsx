"use client";
/*
 * Posts a form as JSON to an API route and shows field errors inline.
 * Field names support dots for nesting (address.city) and [] for arrays (categories[]).
 * Checkboxes named without [] become booleans; inputs with data-type="number" / "money" are converted.
 */
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  action: string; method?: "POST" | "PUT" | "PATCH" | "DELETE"; children: React.ReactNode; className?: string;
  redirect?: string | ((data: any) => string); refresh?: boolean; submitLabel?: string; submitClass?: string; confirm?: string;
  success?: string; resetOnSuccess?: boolean; extra?: Record<string, unknown>; onDone?: (data: any) => void;
};

function setPath(obj: any, path: string, value: unknown) {
  const parts = path.split(".");
  let o = obj;
  parts.slice(0, -1).forEach((k) => { o[k] ??= {}; o = o[k]; });
  o[parts[parts.length - 1]] = value;
}

export function serialize(form: HTMLFormElement) {
  const out: any = {};
  const els = Array.from(form.elements) as any[];
  for (const el of els) {
    if (!el.name || el.disabled || el.type === "submit") continue;
    const isArr = el.name.endsWith("[]");
    const name = isArr ? el.name.slice(0, -2) : el.name;
    if (el.type === "checkbox") {
      if (isArr) { if (!out.__arr?.[name]) { out.__arr ??= {}; out.__arr[name] = []; } if (el.checked) out.__arr[name].push(el.value); }
      else setPath(out, name, el.checked);
      continue;
    }
    if (el.type === "radio") { if (el.checked) setPath(out, name, el.value); continue; }
    if (el.tagName === "SELECT" && el.multiple) { setPath(out, name, Array.from(el.selectedOptions as ArrayLike<HTMLOptionElement>).map((o) => o.value)); continue; }
    let v: unknown = el.value;
    const t = el.dataset.type;
    if (t === "number") v = el.value === "" ? null : Number(el.value);
    if (t === "money") v = el.value === "" ? null : Math.round(Number(el.value) * 100);
    if (t === "optional" && el.value === "") v = undefined;
    if (t === "list") v = el.value.split(",").map((s: string) => s.trim()).filter(Boolean);
    if (t === "json") { try { v = JSON.parse(el.value || "{}"); } catch { v = el.value; } }
    if (isArr) { out.__arr ??= {}; (out.__arr[name] ??= []).push(v); } else setPath(out, name, v);
  }
  for (const [k, v] of Object.entries(out.__arr ?? {})) setPath(out, k, v);
  delete out.__arr;
  return out;
}

export function JsonForm({ action, method = "POST", children, className = "", redirect, refresh = true, submitLabel = "Save", submitClass = "btn btn-primary", confirm, success, resetOnSuccess, extra, onDone }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<{ path: string; message: string }[]>([]);
  const [ok, setOk] = useState<string | null>(null);
  return (
    <form noValidate={false} className={className} onSubmit={async (e) => {
      e.preventDefault();
      if (confirm && !window.confirm(confirm)) return;
      setBusy(true); setError(null); setFields([]); setOk(null);
      const form = e.currentTarget;
      try {
        const body = { ...serialize(form), ...extra };
        const res = await fetch(action, { method, headers: { "content-type": "application/json" }, body: method === "DELETE" && !Object.keys(body).length ? undefined : JSON.stringify(body) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setError(data.error ?? `Request failed (${res.status})`); setFields(data.fields ?? []); return; }
        onDone?.(data);
        if (success) setOk(typeof data.message === "string" ? data.message : success);
        if (resetOnSuccess) form.reset();
        if (redirect) router.push(typeof redirect === "function" ? redirect(data) : redirect);
        else if (refresh) router.refresh();
      } catch { setError("Network error. Please try again."); } finally { setBusy(false); }
    }}>
      {children}
      {fields.length > 0 && (
        <ul role="alert" className="mt-3 grid gap-1 rounded-xl bg-danger-soft p-3 text-sm text-danger">
          {fields.map((f, i) => <li key={i}><strong>{f.path || "Form"}:</strong> {f.message}</li>)}
        </ul>
      )}
      {error && !fields.length && <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
      {ok && <p role="status" className="mt-3 rounded-xl bg-moss-soft px-3 py-2 text-sm text-moss">{ok}</p>}
      {submitLabel && <div className="mt-4"><button className={submitClass} disabled={busy}>{busy ? "Working…" : submitLabel}</button></div>}
    </form>
  );
}

export function ActionButton({ action, method = "POST", label, className = "btn btn-ghost btn-sm", body, confirm, done }: { action: string; method?: Props["method"]; label: string; className?: string; body?: unknown; confirm?: string; done?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" className={className} disabled={busy} onClick={async () => {
        if (confirm && !window.confirm(confirm)) return;
        setBusy(true); setMsg(null);
        const r = await fetch(action, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
        const d = await r.json().catch(() => ({}));
        setBusy(false);
        setMsg(r.ok ? { ok: true, t: d.message ?? done ?? "Done" } : { ok: false, t: d.error ?? "Failed" });
        if (r.ok) router.refresh();
      }}>{busy ? "Working…" : label}</button>
      {msg && <span role="status" className={`text-xs ${msg.ok ? "text-moss" : "text-danger"}`}>{msg.t}</span>}
    </span>
  );
}
