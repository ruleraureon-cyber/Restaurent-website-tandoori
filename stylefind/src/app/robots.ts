import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
export default function robots(): MetadataRoute.Robots {
  if (env.appEnv !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/merchant/", "/api/", "/go/", "/account"] }, sitemap: `${env.appUrl}/sitemap.xml` };
}
