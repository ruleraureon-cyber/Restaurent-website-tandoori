/*
 * Development only: <demo-slug>.localhost serves that demo retailer's storefront, so outbound
 * "Visit official website" links land on a separate origin exactly as they would for a real shop.
 */
import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const m = host.match(/^([a-z0-9-]+-demo)\.localhost(?::\d+)?$/);
  if (!m || process.env.ALLOW_DEMO_DATA !== "true" || process.env.APP_ENV === "production") return NextResponse.next();
  const path = req.nextUrl.pathname;
  if (path.startsWith("/_next") || path.startsWith("/demo-img") || path.startsWith("/demo-store")) return NextResponse.next();
  if (path === "/.well-known/stylefind-verification.txt") return new NextResponse("demo", { headers: { "content-type": "text/plain" } });
  const url = req.nextUrl.clone();
  url.pathname = `/demo-store/${m[1]}${path === "/" ? "" : path}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
