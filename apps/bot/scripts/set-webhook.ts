/**
 * يسجّل رابط الـ Webhook لدى تيليجرام يدوياً (البوت يفعل ذلك تلقائياً عند الإقلاع):
 *   npm run set-webhook -w @qfx/bot
 */
import { Bot } from "grammy";
import { registerWebhook } from "../src/webhook-setup";

const token = process.env.TELEGRAM_BOT_TOKEN;
const publicUrl = process.env.PUBLIC_URL?.replace(/\/$/, "");
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

if (!token || !publicUrl || !secret) {
  console.error("Set TELEGRAM_BOT_TOKEN, PUBLIC_URL and TELEGRAM_WEBHOOK_SECRET first.");
  process.exit(1);
}

await registerWebhook({ token, publicUrl, secret, dropPending: true });
const info = await new Bot(token).api.getWebhookInfo();
console.log("Webhook set:", info.url, "| pending:", info.pending_update_count);
