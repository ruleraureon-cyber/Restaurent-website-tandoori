"use client";
import { useState } from "react";
import Link from "next/link";
import { JsonForm } from "@/components/JsonForm";

type L = Record<string, { label: string; hint: string; needsCredentials: "no" | "optional" | "yes"; urlLabel: string }>;
export function AddIntegration({ labels, domain }: { labels: L; domain?: string }) {
  const [kind, setKind] = useState("shopify");
  const l = labels[kind];
  return (
    <div className="mt-6 rounded-xl border border-dashed border-line-strong p-5">
      <h3 className="font-semibold">Connect a catalogue</h3>
      <JsonForm action="/api/merchant/integrations" submitLabel="Connect and sync" success="Connected" className="mt-4 grid gap-4">
        <div className="flex flex-wrap gap-2">
          {Object.entries(labels).map(([k, v]) => (
            <label key={k} className={`chip cursor-pointer ${kind === k ? "chip-active" : ""}`}><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />{v.label}</label>
          ))}
        </div>
        <p className="hint">{l.hint} {kind === "custom_api" && <Link href="/docs/feed-spec" className="btn-link">Feed specification</Link>}</p>
        <div className="field"><label className="label" htmlFor="fu">{l.urlLabel}</label><input id="fu" name="feedUrl" className="input" required placeholder={`https://${domain ?? "yourshop.com"}${kind === "csv_feed" ? "/feeds/products.csv" : kind === "xml_feed" || kind === "wix" ? "/feeds/google.xml" : ""}`} /></div>
        {l.needsCredentials !== "no" && <div className="field"><label className="label" htmlFor="cr">{kind === "shopify" ? "Admin API access token" : "Access token"}{l.needsCredentials === "optional" ? " (optional)" : ""}</label>
          <input id="cr" name="credentials" type="password" autoComplete="off" className="input" required={l.needsCredentials === "yes"} data-type="optional" /><span className="hint">Encrypted at rest. Read-only scopes are enough.</span></div>}
        <div className="field"><label className="label" htmlFor="si">Sync every</label>
          <select id="si" name="syncIntervalMinutes" data-type="number" defaultValue="360" className="input w-auto"><option value="60">hour</option><option value="360">6 hours</option><option value="1440">day</option></select></div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="authorise" className="check mt-0.5" required /> I&apos;m authorised to share this catalogue with STYLEFIND and for it to be displayed with links to our website.</label>
      </JsonForm>
    </div>
  );
}
