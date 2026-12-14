import { Bot } from "grammy";

const COMMANDS = [
  { command: "start", description: "بدء الاستخدام" },
  { command: "help", description: "أوامر المدير" },
  { command: "signal", description: "نشر توصية جديدة" },
  { command: "close", description: "تحديث/إغلاق توصية" },
  { command: "news", description: "نشر خبر" },
  { command: "analysis", description: "نشر تحليل" },
  { command: "pause", description: "إيقاف النشر التلقائي" },
  { command: "resume", description: "استئناف النشر التلقائي" },
  { command: "status", description: "حالة المهام" },
  { command: "tick", description: "تشغيل المهام الآن" },
  { command: "id", description: "عرض المعرّف" },
];

/** الانتظار قبل كل محاولة إضافية لتسجيل الـ Webhook عند الإقلاع (5 محاولات بالمجموع) */
export const WEBHOOK_RETRY_DELAYS = [5_000, 15_000, 45_000, 120_000];

export function webhookUrl(publicUrl: string): string {
  return `${publicUrl.replace(/\/$/, "")}/telegram/webhook`;
}

/**
 * يسجّل رابط الـ Webhook وأوامر البوت لدى تيليجرام.
 * يُستدعى عند كل إقلاع (لا حاجة لخطوة يدوية بعد النشر أو بعد تغيير السر)،
 * ومن سكربت set-webhook يدوياً عند الحاجة.
 */
export async function registerWebhook(opts: {
  token: string;
  publicUrl: string;
  secret: string;
  dropPending?: boolean;
}): Promise<string> {
  const bot = new Bot(opts.token);
  const url = webhookUrl(opts.publicUrl);
  await bot.api.setWebhook(url, {
    secret_token: opts.secret,
    allowed_updates: ["message", "channel_post", "callback_query"],
    drop_pending_updates: opts.dropPending ?? false,
  });
  await bot.api.setMyCommands(COMMANDS);
  return url;
}

/**
 * فحص دوري: إذا ضاع الـ Webhook (فشل التسجيل عند الإقلاع، أو حذفه أحد، أو تغيّر الرابط)
 * يعيد تسجيله. استدعاء getWebhookInfo واحد كل مرة — لا يكلف شيئاً.
 */
export async function ensureWebhook(opts: { token: string; publicUrl: string; secret: string }): Promise<{ url: string; reregistered: boolean; pending: number; last_error: string | null }> {
  const bot = new Bot(opts.token);
  const info = await bot.api.getWebhookInfo();
  const url = webhookUrl(opts.publicUrl);
  if (info.url === url) {
    return { url, reregistered: false, pending: info.pending_update_count, last_error: info.last_error_message ?? null };
  }
  await registerWebhook(opts);
  return { url, reregistered: true, pending: info.pending_update_count, last_error: info.last_error_message ?? null };
}
