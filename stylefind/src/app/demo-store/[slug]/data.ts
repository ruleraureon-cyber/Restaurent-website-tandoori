import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { DEMO_MERCHANTS, demoShopifyProducts } from "../../../../fixtures/demo-data";

export function demoMerchant(slug: string) {
  if (!env.allowDemoData) notFound();
  const m = DEMO_MERCHANTS.find((d) => d.slug === slug);
  if (!m) notFound();
  return { m, products: demoShopifyProducts(m) };
}
export const stylefindUrl = () => env.appUrl;
