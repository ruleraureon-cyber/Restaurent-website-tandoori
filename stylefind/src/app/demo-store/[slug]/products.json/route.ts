/* Shopify-format storefront feed for demo merchants, so the real Shopify connector can be exercised end to end. */
import { env } from "@/lib/env";
import { DEMO_MERCHANTS, demoShopifyProducts } from "../../../../../fixtures/demo-data";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!env.allowDemoData) return new Response("Not found", { status: 404 });
  const { slug } = await params;
  const m = DEMO_MERCHANTS.find((d) => d.slug === slug);
  if (!m) return new Response("Not found", { status: 404 });
  const page = Number(new URL(req.url).searchParams.get("page") ?? 1);
  return Response.json({ products: page === 1 ? demoShopifyProducts(m) : [] });
}
