/* GET /api/v1/products?ids=a,b,c — current price/stock for saved items (no account needed). */
import { handle, json, limit } from "@/lib/api";
import { productsByIds } from "@/lib/products";

export const GET = handle(async (req) => {
  limit(req, "products", 60);
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",");
  return json({ products: await productsByIds(ids) }, 200, { "cache-control": "no-store" });
});
