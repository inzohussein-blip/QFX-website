import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

// مسارات الفريق لا تُذكر هنا (robots.txt عام ويكشفها) — عليها noindex وبوابة سرية في proxy.ts
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/account", "/auth/"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
