/**
 * رابط الموقع للروابط المطلقة (خريطة الموقع، robots، صور المشاركة، canonical):
 * NEXT_PUBLIC_SITE_URL إن ضُبط، وإلا نطاق الإنتاج الذي يعطيه Vercel تلقائياً، ثم رابط النشر الحالي.
 */
function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel =
    process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    process.env.VERCEL_URL;
  return vercel ? `https://${vercel}` : "http://localhost:3000";
}

export const siteConfig = {
  name: "QFX",
  title: "QFX — وكيلك المعتمد في أسواق الفوركس",
  description:
    "انضم إلى مجتمع QFX للتداول: حساب لدى وسيط مرخّص عبر وكالتنا، توصيات يومية بسجل أداء شفاف، تحليلات فنية، وأخبار المفكرة الاقتصادية بالعربية.",
  url: siteUrl(),
  // رابط الإحالة واسم الوسيط وقنوات التواصل: من لوحة التحكم عبر getSiteLinks() / useSiteLinks()
  nav: [
    { href: "/", label: "الرئيسية" },
    { href: "/markets", label: "الأسواق" },
    { href: "/signals", label: "التوصيات" },
    { href: "/feed", label: "المجتمع والأخبار" },
    { href: "/how-it-works", label: "كيف نعمل" },
  ],
};
