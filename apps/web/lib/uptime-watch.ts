/**
 * مراقبة البوت من الموقع: يفحص `/health` للبوت كل 10 دقائق،
 * وبعد فشلين متتاليين يرسل إشعار متصفح للفريق، ثم إشعار عودة عند التعافي.
 * (لا يستورد server-only لأنه يعمل من instrumentation)
 */
import { createSql } from "@qfx/shared/pg-db";

const EVERY_MS = 10 * 60_000;
const FAILS_TO_ALERT = 2;

export function startBotWatch() {
  const base = (process.env.BOT_API_URL || process.env.BOT_PUBLIC_URL || "").replace(/\/$/, "");
  if (!base || process.env.NODE_ENV !== "production") return;
  let fails = 0;
  let alerted = false;
  const check = async () => {
    let ok = false;
    try {
      const r = await fetch(`${base}/health`, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
      ok = r.ok;
    } catch {
      ok = false;
    }
    if (ok) {
      if (alerted) await notifyStaff("✅ البوت عاد للعمل", "خدمة البوت تستجيب من جديد.").catch(() => {});
      fails = 0;
      alerted = false;
      return;
    }
    fails++;
    if (fails >= FAILS_TO_ALERT && !alerted) {
      alerted = true;
      console.error(`[qfx-web] bot health failed ${fails}x`);
      await notifyStaff("⚠️ البوت متوقف", "خدمة البوت لا تستجيب منذ 20 دقيقة تقريباً — راجع Railway.").catch(() => {});
    }
  };
  setInterval(() => void check(), EVERY_MS).unref?.();
}

async function notifyStaff(title: string, body: string) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const url = process.env.DATABASE_URL;
  if (!pub || !priv || !url) return;
  const webpush = await import("web-push");
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  const sql = createSql(url, { max: 1 });
  try {
    const rows = await sql<{ endpoint: string; p256dh: string; auth: string }[]>`
      select endpoint, p256dh, auth from push_subscriptions where scope = 'staff' limit 200`;
    await Promise.all(
      rows.map((s) =>
        webpush
          .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title, body, url: "/admin" }), { TTL: 3600 })
          .catch(() => {}),
      ),
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}
