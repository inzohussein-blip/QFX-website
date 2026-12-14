import type { NextConfig } from "next";
import path from "node:path";

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  // الحزمة المشتركة مكتوبة بـ TypeScript
  transpilePackages: ["@qfx/shared"],
  outputFileTracingRoot: path.join(__dirname, "../../"),
  poweredByHeader: false,
  // كاش الصفحات في الذاكرة: 20MB بدل 50MB الافتراضية (الصفحات تُعاد من القرص عند الحاجة) — رام أقل على Railway
  cacheMaxMemorySize: 20 * 1024 * 1024,
  // مكتبة Postgres تعمل كما هي من node_modules (بدون تجميع)
  serverExternalPackages: ["postgres"],
  // رفع الصور يمر عبر إجراء الخادم إلى Railway Bucket (بعد ضغطها في المتصفح)
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // خط صور المشاركة يُقرأ من الملفات وقت التشغيل
  outputFileTracingIncludes: { "/api/og": ["./lib/og-fonts/**"] },
  // Railway/Docker: خادم مستقل صغير (لا يؤثر على Vercel)
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // صفحات الفريق: لا فهرسة ولا أرشفة (بدل ذكرها في robots.txt العام)
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }];
    return [
      // رؤوس أمان لكل الصفحات: منع التضمين في إطار (clickjacking) وإجبار HTTPS ومنع تخمين النوع.
      // CSP هنا لا تقيّد السكربتات (ودجات TradingView والتحليلات) بل تمنع التضمين والقواعد الخطرة فقط.
      { source: "/:path*", headers: SECURITY_HEADERS },
      ...["/admin/:path*", "/admin", "/login", "/mfa", "/staff/:path*"].map((source) => ({ source, headers: noindex })),
    ];
  },
  // المتصفحات تطلب /favicon.ico تلقائياً
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon-192.png" }];
  },
  async redirects() {
    // عنوان واحد للموقع (أفضل للسيو): www → qfx-group.com — مسارات /api مستثناة (Webhooks و MT5).
    // نطاق Railway الأصلي صار بوابة لوحة التحكم (ADMIN_HOST) ويُستبعد من الفهرسة في proxy.ts
    const canonical = [
      { type: "host" as const, value: "www.qfx-group.com" },
    ].map((has) => ({ source: "/:path((?!api/).*)", has: [has], destination: "https://qfx-group.com/:path", permanent: true }));
    return [
      ...canonical,
      // الروابط القديمة /markets?s=XAUUSD → /markets/xauusd (تُعالج قبل الصفحة فتبقى /markets ثابتة)
      { source: "/markets", has: [{ type: "query", key: "s", value: "(?<sym>[A-Za-z0-9]{2,12})" }], destination: "/markets/:sym", permanent: true },
      // صفحات اللوحة المدمجة في «التحليلات» والمحذوفة (روابط قديمة ومفضلة المتصفح)
      { source: "/admin/performance", destination: "/admin/analytics?tab=performance", permanent: false },
      { source: "/admin/funnel", destination: "/admin/analytics?tab=funnel", permanent: false },
      { source: "/admin/links", destination: "/admin/analytics?tab=links", permanent: false },
      { source: "/admin/flow-map", destination: "/admin/flow", permanent: false },
    ];
  },
};

export default nextConfig;
