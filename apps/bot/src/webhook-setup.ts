import { Bot } from "grammy";

const COMMANDS = [
  { command: "start", description: "بدء الاستخدام" },
  { command: "help", description: "أوامر المدير" },
  { command: "signal", description: "نشر توصية جديدة" },
  { command: "close", description: "تحديث/إغلاق توصية" },
  { command: "news", description: "نشر خبر" },
  { command: "analysis", description: "نشر تحليل" },
  { command: "chart", description: "صورة شارت: /chart XAUUSD 1h" },
  { command: "pause", description: "إيقاف النشر التلقائي" },
  { command: "resume", description: "استئناف النشر التلقائي" },
  { command: "status", description: "حالة المهام" },
  { command: "tick", description: "تشغيل المهام الآن" },
  { command: "id", description: "عرض المعرّف" },
];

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
  const url = `${opts.publicUrl.replace(/\/$/, "")}/telegram/webhook`;
  await bot.api.setWebhook(url, {
    secret_token: opts.secret,
    allowed_updates: ["message", "channel_post", "callback_query"],
    drop_pending_updates: opts.dropPending ?? false,
  });
  await bot.api.setMyCommands(COMMANDS);
  return url;
}
