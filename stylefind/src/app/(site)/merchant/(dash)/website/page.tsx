import { loadMerchantPage } from "@/lib/merchant-page";
import { instructions } from "@/lib/verification";
import { JsonForm } from "@/components/JsonForm";

export const metadata = { title: "Website verification" };

export default async function Website() {
  const d = await loadMerchantPage();
  return (
    <div className="grid gap-6">
      {d.websites.map((w: any) => {
        const ins = instructions(w.domain, w.verification_token);
        return (
          <section key={w.id} className="card p-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-semibold">{w.domain}</h2>
              {w.verified_at ? <span className="badge badge-moss">Verified {new Date(w.verified_at).toLocaleDateString()}</span> : <span className="badge badge-amber">Not verified</span>}
            </div>
            {!w.verified_at && (
              <>
                <p className="mt-2 text-sm text-ink-2">Prove you control <strong>{w.domain}</strong> with any one of these methods, then press Check.</p>
                <div className="mt-5 grid gap-4">
                  {([["meta_tag", "Add a meta tag to your homepage", <code key="m" className="block overflow-x-auto rounded-lg bg-paper-2 p-3 text-xs">{ins.meta_tag.html}</code>, "Shopify: Online Store → Themes → Edit code → theme.liquid, inside <head>. WordPress: use your SEO plugin's verification field or header code."],
                    ["dns_txt", "Add a DNS TXT record", <code key="d" className="block overflow-x-auto rounded-lg bg-paper-2 p-3 text-xs">Host: {ins.dns_txt.host}<br />Type: TXT<br />Value: {ins.dns_txt.value}</code>, "Set this in your domain registrar or DNS provider. Changes can take up to an hour."],
                    ["well_known_file", "Upload a file", <code key="f" className="block overflow-x-auto rounded-lg bg-paper-2 p-3 text-xs">{ins.well_known_file.url}<br />containing: {ins.well_known_file.contents}</code>, "Good for custom-built sites."]] as const).map(([method, title, code, hint]) => (
                    <div key={method} className="rounded-xl border border-line p-4">
                      <p className="font-semibold">{title}</p>{code}<p className="hint mt-2">{hint}</p>
                      <JsonForm action="/api/merchant/website/verify" extra={{ websiteId: w.id, method }} submitLabel="Check" submitClass="btn btn-primary btn-sm" success="Verified"><span /></JsonForm>
                    </div>
                  ))}
                </div>
                {w.last_check_error && <p className="mt-4 text-sm text-danger">Last check ({new Date(w.last_check_at).toLocaleString()}): {w.last_check_error}</p>}
              </>
            )}
            {w.verified_at && (
              <JsonForm action="/api/merchant/website/referral" method="PUT" extra={{ websiteId: w.id }} success="Saved" className="mt-5">
                <div className="field"><label className="label" htmlFor={`rp-${w.id}`}>Referral / affiliate parameters (optional)</label>
                  <input id={`rp-${w.id}`} name="params" defaultValue={w.referral_params ?? ""} className="input" placeholder="ref=stylefind&aff_id=123" />
                  <span className="hint">Added to every visit we send you, alongside utm_source=stylefind. Only use parameters from an agreement you have in place.</span></div>
              </JsonForm>
            )}
          </section>
        );
      })}
    </div>
  );
}
