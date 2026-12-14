import { serve } from "@hono/node-server";
import { getEnv } from "./env";
import { runTick } from "./engine/tick";
import { createApp } from "./server";
import { migrateOnBoot } from "./db";
import { WEBHOOK_RETRY_DELAYS, registerWebhook } from "./webhook-setup";
import { retry } from "./retry";

const env = getEnv();
await migrateOnBoot().catch((e) => {
  console.error("[qfx-bot] migration failed", e instanceof Error ? e.message : e);
  process.exit(1);
});
const app = createApp();

const server = serve({ fetch: app.fetch, port: env.port }, (info) => {
  console.log(`[qfx-bot] listening on :${info.port}`);
  if (!env.adminIds.size) console.warn("[qfx-bot] TELEGRAM_ADMIN_IDS is empty — admin commands are disabled");
});

// تسجيل الـ Webhook تلقائياً عند الإقلاع (يكفي ضبط PUBLIC_URL) — فشلُه لا يوقف الخادم
if (env.publicUrl) {
  // خطأ شبكة عابر عند الإقلاع لا يجب أن يترك البوت بلا Webhook: 5 محاولات بانتظار متزايد
  // (فورية، ثم بعد 5 و15 و45 ثانية و2 دقيقة). ومهمة webhook_guard تعيد التسجيل كل 30 دقيقة إن ضاع.
  retry(
    () => registerWebhook({ token: env.telegramToken, publicUrl: env.publicUrl, secret: env.webhookSecret }),
    WEBHOOK_RETRY_DELAYS,
    (attempt, e) => console.warn(`[qfx-bot] webhook registration attempt ${attempt} failed, retrying`, e instanceof Error ? e.message : e),
  )
    .then((url) => console.log(`[qfx-bot] webhook registered: ${url}`))
    .catch((e) => console.error(`[qfx-bot] webhook registration failed after ${WEBHOOK_RETRY_DELAYS.length + 1} attempts`, e instanceof Error ? e.message : e));
} else {
  console.warn("[qfx-bot] PUBLIC_URL is empty — webhook not registered");
}

/**
 * جدولة داخلية (Railway أو أي خادم دائم التشغيل): تغني عن cron خارجي/GitHub Actions.
 * BOT_INTERNAL_TICK_MIN=5 مثلاً. القفل في قاعدة البيانات يمنع تداخل دورتين.
 */
let tickTimer: ReturnType<typeof setInterval> | undefined;
if (env.internalTickMin > 0) {
  const every = env.internalTickMin * 60_000;
  const run = () =>
    runTick(new Date()).catch((e) => console.error("[qfx-bot] internal tick failed", e instanceof Error ? e.message : e));
  setTimeout(run, 30_000).unref();
  tickTimer = setInterval(run, every);
  console.log(`[qfx-bot] internal scheduler every ${env.internalTickMin} min`);
}

for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    if (tickTimer) clearInterval(tickTimer);
    server.close(() => process.exit(0));
  });
}
