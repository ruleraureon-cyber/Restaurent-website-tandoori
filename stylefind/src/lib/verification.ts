/*
 * Website ownership verification. A merchant proves control of their domain by one of:
 *   - DNS TXT record:  stylefind-verification=<token>   (on the domain)
 *   - HTML meta tag:   <meta name="stylefind-verification" content="<token>">  (on the homepage)
 *   - File:            https://<domain>/.well-known/stylefind-verification.txt containing <token>
 * Only a verified domain can have products synchronised or receive referral traffic.
 */
import dns from "node:dns/promises";
import { safeFetch } from "./net";

export type VerifyMethod = "dns_txt" | "meta_tag" | "well_known_file";

export function instructions(domain: string, token: string) {
  return {
    dns_txt: { record: "TXT", host: domain, value: `stylefind-verification=${token}` },
    meta_tag: { html: `<meta name="stylefind-verification" content="${token}">` },
    well_known_file: { url: `https://${domain}/.well-known/stylefind-verification.txt`, contents: token },
  };
}

export async function checkOwnership(siteUrl: string, domain: string, token: string, method: VerifyMethod): Promise<{ ok: boolean; detail: string }> {
  try {
    if (method === "dns_txt") {
      const records = (await dns.resolveTxt(domain)).map((r) => r.join(""));
      return records.includes(`stylefind-verification=${token}`)
        ? { ok: true, detail: "TXT record found" }
        : { ok: false, detail: `No matching TXT record on ${domain} yet (DNS changes can take up to an hour).` };
    }
    if (method === "meta_tag") {
      const r = await safeFetch(siteUrl + "/", { maxBytes: 3 * 1024 * 1024, accept: "text/html" });
      const metas = r.body.match(/<meta\b[^>]*>/gi) ?? [];
      const found = metas.some((m) => /name=["']stylefind-verification["']/i.test(m) && new RegExp(`content=["']${token}["']`).test(m));
      return found ? { ok: true, detail: "Meta tag found on homepage" } : { ok: false, detail: `The homepage (HTTP ${r.status}) does not contain the verification meta tag.` };
    }
    const r = await safeFetch(`${siteUrl}/.well-known/stylefind-verification.txt`, { maxBytes: 4096, accept: "text/plain" });
    return r.status === 200 && r.body.trim() === token
      ? { ok: true, detail: "Verification file found" }
      : { ok: false, detail: `Verification file not found or does not match (HTTP ${r.status}).` };
  } catch (e) {
    return { ok: false, detail: (e as Error).message };
  }
}
