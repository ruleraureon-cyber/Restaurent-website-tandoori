import { handle, json, limit } from "@/lib/api";
import { shopProfile } from "@/lib/shops";

export const GET = handle(async (req, ctx: { params: Promise<{ slug: string }> }) => {
  limit(req, "shop", 120);
  const p = await shopProfile((await ctx.params).slug);
  if (!p) return json({ error: "Shop not found" }, 404);
  const { merchant: m } = p;
  return json({
    id: m.id, slug: m.slug, name: m.business_name, description: m.description, type: m.merchant_type, domain: m.domain, isDemo: m.is_demo,
    visitUrl: `/go/${m.slug}?s=profile`, stores: p.stores, delivery: p.delivery, rating: p.rating, products: p.products, productCount: p.productCount,
  });
});
