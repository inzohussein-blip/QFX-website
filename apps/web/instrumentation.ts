import * as Sentry from "@sentry/nextjs";
import { SENTRY_DSN, sentryOptions } from "@/lib/sentry-options";

/**
 * عند إقلاع الخادم: ترحيلات قاعدة البيانات + تحديث الكاش (Node فقط)، ومراقبة الأخطاء إن ضُبطت.
 */
export async function register() {
  if (SENTRY_DSN && (process.env.NEXT_RUNTIME === "nodejs" || process.env.NEXT_RUNTIME === "edge")) Sentry.init(sentryOptions());
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { onNodeStart } = await import("./instrumentation-node");
    await onNodeStart();
  }
}

/** يلتقط أخطاء الصفحات وServer Actions والمسارات */
export const onRequestError = SENTRY_DSN ? Sentry.captureRequestError : undefined;
