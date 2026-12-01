/* Outbound redirect to the retailer's own website (never framed). Counts the click; adds agreed referral params. */
import { NextResponse } from "next/server";
import { resolveReferral, type ReferralSource } from "@/lib/referral";
import { rateLimit, clientIp } from "@/lib/rate-limit";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const u = new URL(req.url);
  const s = u.searchParams.get("s");
  const source: ReferralSource = s === "profile" || s === "product_preview" || s === "sponsored" ? s : "search_result";
  // Click-flooding protection: over the limit, still redirect but don't count.
  const counted = rateLimit(`go:${clientIp(req.headers)}`, 60, 60_000).ok;
  const dest = counted ? await resolveReferral(slug, u.searchParams.get("p"), u.searchParams.get("e"), source) : null;
  if (!dest) {
    if (!counted) return NextResponse.redirect(new URL(`/shop/${encodeURIComponent(slug)}`, req.url), 303);
    return NextResponse.redirect(new URL("/?unavailable=1", req.url), 303);
  }
  return new NextResponse(null, { status: 302, headers: { location: dest, "cache-control": "no-store", "referrer-policy": "origin" } });
}
