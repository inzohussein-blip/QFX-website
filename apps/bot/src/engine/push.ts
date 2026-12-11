// إشعارات المتصفح (Web Push — مجانية): تصل لجوال/كمبيوتر الفريق حتى لو اللوحة مغلقة
import * as webpush from "web-push";
import { isPaidActive, topicOfPostKind, wantsSignal } from "@qfx/shared";
import { db } from "../db";

let configured: boolean | null = null;

function setup(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  configured = Boolean(pub && priv);
  if (configured) webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub!, priv!);
  return configured;
}

const stripTags = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** يرسل إشعاراً لكل أجهزة الفريق المشتركة؛ يحذف الاشتراكات المنتهية */
export async function pushToStaff(title: string, body: string, url = "/admin") {
  if (!setup()) return { sent: 0, skipped: "VAPID keys not set" };
  const { data } = await db().from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("scope", "staff").limit(200);
  let sent = 0;
  const payload = JSON.stringify({ title: stripTags(title).slice(0, 120), body: stripTags(body).slice(0, 300), url });
  await Promise.all(
    (data ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db().from("push_subscriptions").delete().eq("id", s.id);
      }
    }),
  );
  return { sent };
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

async function sendAll(subs: Sub[], payload: string): Promise<number> {
  let sent = 0;
  // دفعات صغيرة حتى لا نفتح مئات الاتصالات دفعة واحدة (ذاكرة/شبكة أقل)
  for (let i = 0; i < subs.length; i += 25) {
    await Promise.all(
      subs.slice(i, i + 25).map(async (s) => {
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) await db().from("push_subscriptions").delete().eq("id", s.id);
        }
      }),
    );
  }
  return sent;
}

const payloadOf = (title: string, body: string, url: string) =>
  JSON.stringify({ title: stripTags(title).slice(0, 120), body: stripTags(body).slice(0, 300), url });

/** إشعار لأجهزة عميل محدد (تنبيهات الأسعار الخاصة) */
export async function pushToClient(clientId: string, title: string, body: string, url = "/account") {
  if (!setup()) return 0;
  const { data } = await db().from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("client_id", clientId).limit(10);
  return sendAll((data ?? []) as Sub[], payloadOf(title, body, url));
}

/**
 * إشعار للعملاء حسب اختياراتهم:
 *  - topic: موضوع المحتوى (signals/news/event_alert/articles)
 *  - assetClass: لتوصيات سوق معيّن (يحترم أسواق العميل المختارة)
 *  - paidOnly: للتوصيات المدفوعة — العملاء ذوو الخطة المدفوعة الفعّالة فقط
 */
export async function pushToClients(
  opts: { topic: string; assetClass?: string | null; paidOnly?: boolean },
  title: string,
  body: string,
  url = "/",
): Promise<number> {
  if (!setup()) return 0;
  let q = db().from("leads").select("id, topics, plan, paid_until").contains("topics", [opts.topic]);
  if (opts.paidOnly) q = q.eq("plan", "paid");
  const { data: clients, error } = await q.limit(5000);
  if (error) {
    console.error("[push] clients", error.message);
    return 0;
  }
  const ids = (clients ?? [])
    .filter((c) => (opts.topic === "signals" ? wantsSignal(c.topics ?? [], opts.assetClass) : true))
    .filter((c) => !opts.paidOnly || isPaidActive(c.plan, c.paid_until))
    .map((c) => c.id as string);
  if (!ids.length) return 0;
  const payload = payloadOf(title, body, url);
  let sent = 0;
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db().from("push_subscriptions").select("id, endpoint, p256dh, auth").in("client_id", ids.slice(i, i + 200));
    sent += await sendAll((data ?? []) as Sub[], payload);
  }
  return sent;
}

/** بعد نشر منشور في القناة: إشعار العملاء المهتمين بموضوعه */
export async function notifyClientsForPost(post: { kind: string; title: string | null; body: string; id: string; external_id?: string | null }) {
  // إعلان المقالات له إشعاره الخاص (موضوع «المقالات») — لا نكرره كخبر
  if (post.external_id?.startsWith("article:")) return 0;
  const topic = topicOfPostKind(post.kind);
  if (!topic) return 0;
  const text = stripTags(post.body).replace(/\s+/g, " ").trim();
  return pushToClients({ topic }, post.title?.trim() || text.slice(0, 80), text.slice(0, 200), topic === "event_alert" ? "/calendar" : "/feed");
}
