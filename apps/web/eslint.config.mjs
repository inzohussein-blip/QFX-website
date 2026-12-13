import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/** فحص الكود: قواعد Next.js الأساسية (أداء الويب) + TypeScript */
const config = [
  { ignores: [".next/**", "public/**", "next-env.d.ts", "node_modules/**", "playwright-report/**", "test-results/**"] },
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      // الصور الخارجية (أغلفة المقالات وصور الوسائط) تُعرض بـ <img> عن قصد
      "@next/next/no-img-element": "off",
    },
  },
  {
    // صفحات وتخطيطات app/ مكونات خادم (Server Components) تُرسم مرة لكل طلب على الخادم،
    // فاستدعاء Date.now() فيها آمن؛ قاعدة النقاء تخص المكونات التي تُعاد رسمها في المتصفح.
    // أي ملف هنا يحتوي "use client" يجب أن يُستثنى من هذا (لا يوجد حالياً).
    files: ["app/**/page.tsx", "app/**/layout.tsx", "app/**/_tabs/*.tsx"],
    rules: { "react-hooks/purity": "off" },
  },
];

export default config;
