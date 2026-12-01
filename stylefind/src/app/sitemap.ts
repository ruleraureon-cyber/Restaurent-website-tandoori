import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { q } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const shops = await q<{ slug: string; updated_at: Date }>("SELECT slug, updated_at FROM merchants WHERE status='approved' AND NOT is_demo").catch(() => []);
  return [
    { url: `${env.appUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${env.appUrl}/merchants`, priority: 0.6 },
    { url: `${env.appUrl}/about`, priority: 0.4 },
    ...shops.map((s) => ({ url: `${env.appUrl}/shop/${s.slug}`, lastModified: s.updated_at, changeFrequency: "daily" as const, priority: 0.8 })),
  ];
}
