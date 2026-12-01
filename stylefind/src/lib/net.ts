/*
 * Outbound fetches to merchant-supplied URLs (feeds, ownership checks).
 * Guards against SSRF: only http(s), no credentials in URLs, hostnames must resolve to public
 * addresses (private / loopback / link-local blocked unless ALLOW_PRIVATE_FEED_HOSTS in dev/test),
 * redirects re-validated, size and time limits enforced.
 */
import dns from "node:dns/promises";
import net from "node:net";
import { env } from "./env";

export class UnsafeUrlError extends Error {}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v.startsWith("::ffff:10.") || v.startsWith("::ffff:192.168.");
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL;
  try { u = new URL(raw); } catch { throw new UnsafeUrlError("Not a valid URL"); }
  if (u.protocol !== "https:" && !(u.protocol === "http:" && env.allowPrivateFeedHosts)) throw new UnsafeUrlError("URL must use https");
  if (u.username || u.password) throw new UnsafeUrlError("URLs with embedded credentials are not allowed");
  if (env.allowPrivateFeedHosts) return u;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new UnsafeUrlError("Host is not public");
  const addrs = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (addrs.length === 0) throw new UnsafeUrlError("Host does not resolve");
  if (addrs.some(isPrivateIp)) throw new UnsafeUrlError("Host resolves to a private address");
  return u;
}

export async function safeFetch(raw: string, opts: { maxBytes?: number; timeoutMs?: number; headers?: Record<string, string>; accept?: string } = {}): Promise<{ status: number; url: string; contentType: string; body: string }> {
  const maxBytes = opts.maxBytes ?? 15 * 1024 * 1024;
  let url = (await assertPublicUrl(raw)).toString();
  for (let hop = 0; hop < 4; hop++) {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
      headers: { "user-agent": "STYLEFIND-CatalogueSync/0.1 (+https://stylefind.app/bot)", accept: opts.accept ?? "*/*", ...opts.headers },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = (await assertPublicUrl(new URL(res.headers.get("location")!, url).toString())).toString();
      continue;
    }
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) { await reader.cancel(); throw new Error(`Response exceeds ${Math.round(maxBytes / 1048576)} MB limit`); }
        chunks.push(value);
      }
    }
    return { status: res.status, url, contentType: res.headers.get("content-type") ?? "", body: Buffer.concat(chunks).toString("utf8") };
  }
  throw new Error("Too many redirects");
}

/** Normalises a merchant website to its origin and bare domain. */
export function canonicalSite(raw: string): { url: string; domain: string } {
  const withScheme = /^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`;
  const u = new URL(withScheme);
  const domain = u.hostname.toLowerCase().replace(/^www\./, "");
  return { url: `${u.protocol}//${u.host.toLowerCase()}`, domain };
}
