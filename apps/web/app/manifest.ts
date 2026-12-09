import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/** تطبيق الويب (PWA): يُضاف للشاشة الرئيسية ويستقبل الإشعارات كتطبيق عادي */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: "QFX",
    description: "توصيات وأخبار وتنبيهات الأسواق — إشعارات فورية على جوالك",
    lang: "ar",
    dir: "rtl",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0e14",
    theme_color: "#059669",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "التوصيات", url: "/signals" },
      { name: "حسابي", url: "/account" },
    ],
  };
}
