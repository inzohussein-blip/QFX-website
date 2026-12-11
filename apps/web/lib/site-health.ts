import "server-only";
import { siteConfig } from "@/config/site";
import { DEFAULT_BROKER_NAME } from "@/config/site-links";
import { getSiteLinks } from "@/lib/site-settings";
import { getMarkets } from "@/lib/market-data";
import { SENTRY_DSN } from "@/lib/sentry-options";
import { isDbConfigured } from "@/lib/db";
import { bucketConfig } from "@qfx/shared/storage";

/** ok: true = سليم، false = يحتاج إصلاحاً، null = اختياري وغير مفعّل */
export interface HealthCheck {
  id: string;
  label: string;
  ok: boolean | null;
  detail: string;
  fix?: string;
  /** ضروري قبل الإطلاق (يظهر تحذيراً في نظرة عامة) */
  required?: boolean;
}

/** إعدادات الموقع التي تُضبط في متغيرات البيئة (Railway) */
export async function configChecks(): Promise<HealthCheck[]> {
  const links = await getSiteLinks();
  const explicitUrl = Boolean(process.env.NEXT_PUBLIC_SITE_URL);
  const httpsUrl = /^https:\/\//.test(siteConfig.url) && !siteConfig.url.includes("localhost");
  return [
    {
      id: "site_url",
      label: "رابط الموقع",
      ok: httpsUrl,
      detail: `${siteConfig.url}${explicitUrl ? "" : " (تلقائي)"}`,
      fix: "اضبط NEXT_PUBLIC_SITE_URL على نطاقك (مثل https://qfx.com) — يُستخدم في خريطة الموقع وروابط المشاركة",
      required: true,
    },
    {
      id: "referral_url",
      label: "رابط الإحالة لدى الوسيط",
      ok: Boolean(links.referralUrl),
      detail: links.referralUrl ? "مضبوط" : "أزرار «افتح حسابك» تنزل لنموذج الانضمام بدل صفحة التسجيل عند الوسيط",
      fix: "أضفه من لوحة التحكم ← الروابط والتواصل",
      required: true,
    },
    {
      id: "broker_name",
      label: "اسم شركة الوساطة",
      ok: links.brokerName !== DEFAULT_BROKER_NAME,
      detail: links.brokerName,
      fix: "أضفه من لوحة التحكم ← الروابط والتواصل",
      required: true,
    },
    {
      id: "telegram_url",
      label: "قناة تيليجرام",
      ok: Boolean(links.telegramUrl),
      detail: links.telegramUrl || "روابط القناة مخفية من الموقع",
      fix: "أضفه من لوحة التحكم ← الروابط والتواصل (مثل @your_channel)",
      required: true,
    },
    {
      id: "database",
      label: "قاعدة البيانات (Railway Postgres)",
      ok: Boolean(process.env.DATABASE_URL) && isDbConfigured,
      detail: process.env.DATABASE_URL ? "مربوطة" : "بيانات توضيحية — تسجيل العملاء لا يُحفظ",
      fix: "اضبط DATABASE_URL=${{Postgres.DATABASE_URL}} في خدمة الموقع",
      required: true,
    },
    {
      id: "auth_secret",
      label: "سرّ جلسات الفريق",
      ok: (process.env.AUTH_SECRET ?? "").length >= 32,
      detail: (process.env.AUTH_SECRET ?? "").length >= 32 ? "مضبوط" : "ناقص أو أقصر من 32 حرفاً — الدخول للوحة لن يعمل في الإنتاج",
      fix: "اضبط AUTH_SECRET بنص عشوائي من 32 حرفاً أو أكثر",
      required: true,
    },
    {
      id: "storage",
      label: "تخزين الصور (Railway Bucket)",
      ok: Boolean(bucketConfig()),
      detail: bucketConfig() ? "مربوط" : "رفع الصور من اللوحة معطّل",
      fix: "اربط متغيرات الـBucket (S3_ENDPOINT و S3_BUCKET و S3_ACCESS_KEY_ID و S3_SECRET_ACCESS_KEY)",
      required: true,
    },
    {
      id: "bot_api",
      label: "ربط لوحة الإدارة بالبوت",
      ok: process.env.BOT_API_URL && process.env.BOT_API_KEY ? true : null,
      detail: process.env.BOT_API_URL ? "مضبوط" : "غير مضبوط — النشر في تيليجرام من اللوحة متوقف",
      fix: "اضبط BOT_API_URL و BOT_API_KEY بعد نشر البوت",
    },
    {
      id: "push",
      label: "إشعارات الجهاز للفريق",
      ok: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? true : null,
      detail: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ? "مفعّلة" : "اختياري — غير مفعّلة",
      fix: "ولّد مفاتيح بـ npx web-push generate-vapid-keys",
    },
    {
      id: "errors",
      label: "مراقبة الأخطاء (Sentry)",
      ok: SENTRY_DSN ? true : null,
      detail: SENTRY_DSN ? "مفعّلة" : "اختياري — غير مفعّلة",
      fix: "اضبط NEXT_PUBLIC_SENTRY_DSN من sentry.io (خطة مجانية)",
    },
  ];
}

export interface PriceHealth {
  ok: boolean;
  live: number;
  total: number;
  markets: { symbol: string; live: boolean; last: number; lastCandleAgeMin: number }[];
}

/** هل الأسعار حقيقية؟ (أي سوق يعرض بيانات توضيحية = تعذّر الوصول لكل مصادره) */
export async function priceHealth(): Promise<PriceHealth> {
  const { series } = await getMarkets();
  const now = Date.now() / 1000;
  const markets = series.map((s) => ({
    symbol: s.meta.symbol,
    live: !s.demo,
    last: s.last,
    lastCandleAgeMin: Math.round((now - (s.candles.at(-1)?.time ?? now)) / 60),
  }));
  const live = markets.filter((m) => m.live).length;
  return { ok: live === markets.length, live, total: markets.length, markets };
}
