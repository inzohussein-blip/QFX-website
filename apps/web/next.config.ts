import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // الحزمة المشتركة مكتوبة بـ TypeScript
  transpilePackages: ["@qfx/shared"],
  outputFileTracingRoot: path.join(__dirname, "../../"),
  poweredByHeader: false,
  // خط صور المشاركة يُقرأ من الملفات وقت التشغيل
  outputFileTracingIncludes: { "/api/og": ["./lib/og-fonts/**"] },
  // Railway/Docker: خادم مستقل صغير (لا يؤثر على Vercel)
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  async redirects() {
    return [
      // الروابط القديمة /markets?s=XAUUSD → /markets/xauusd (تُعالج قبل الصفحة فتبقى /markets ثابتة)
      { source: "/markets", has: [{ type: "query", key: "s", value: "(?<sym>[A-Za-z0-9]{2,12})" }], destination: "/markets/:sym", permanent: true },
    ];
  },
};

export default nextConfig;
