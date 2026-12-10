import type { BotSettings } from "@qfx/shared";
import { db } from "../db";
import { messageAdmins } from "./approvals";
import { pushToClient, pushToClients, pushToStaff } from "./push";

const DAY = 86_400_000;
const fmtDate = (iso: string, tz: string) =>
  new Intl.DateTimeFormat("ar-u-nu-latn", { dateStyle: "medium", timeZone: tz }).format(new Date(iso));
const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);

/**
 * متابعة الاشتراكات المميزة (كل ساعة):
 * - قبل الانتهاء بـ3 أيام: تذكير للعميل على جهازه + تنبيه للفريق (مرة واحدة لكل فترة اشتراك)
 * - عند الانتهاء: يرجع العميل للخطة المجانية تلقائياً، ويُبلَّغ هو والفريق
 */
export async function runSubscriptions(s: BotSettings, now = new Date()) {
  const tz = s.general.timezone;
  const nowIso = now.toISOString();

  const { data: soon, error: e1 } = await db()
    .from("leads")
    .select("id, public_id, full_name, paid_until")
    .eq("plan", "paid")
    .gt("paid_until", nowIso)
    .lte("paid_until", new Date(now.getTime() + 3 * DAY).toISOString())
    .is("paid_reminded_at", null)
    .limit(200);
  if (e1) throw e1;
  for (const c of soon ?? []) {
    await db().from("leads").update({ paid_reminded_at: nowIso }).eq("id", c.id);
    await pushToClient(c.id, "⏳ اشتراكك المميز ينتهي قريباً", `ينتهي في ${fmtDate(c.paid_until, tz)}. تواصل معنا للتجديد حتى لا تتوقف التوصيات الخاصة.`, "/account");
  }

  const { data: expired, error: e2 } = await db()
    .from("leads")
    .update({ plan: "free", paid_reminded_at: null })
    .eq("plan", "paid")
    .lte("paid_until", nowIso)
    .select("id, public_id, full_name");
  if (e2) throw e2;
  for (const c of expired ?? []) {
    await pushToClient(c.id, "انتهى اشتراكك المميز", "ما زالت الخدمات المجانية مفعّلة. تواصل معنا لتجديد التوصيات الخاصة.", "/account");
  }

  const line = (c: { public_id: string; full_name: string | null }) => `• ${esc(c.public_id)} — ${esc(c.full_name ?? "")}`;
  const parts: string[] = [];
  if (soon?.length) parts.push(`⏳ <b>اشتراكات تنتهي خلال 3 أيام (${soon.length})</b>\n${soon.map(line).join("\n")}`);
  if (expired?.length) parts.push(`⌛ <b>اشتراكات انتهت ورجعت مجانية (${expired.length})</b>\n${expired.map(line).join("\n")}`);
  if (parts.length) {
    await messageAdmins(parts.join("\n\n")).catch(() => undefined);
    await pushToStaff("متابعة الاشتراكات", `${soon?.length ?? 0} تنتهي قريباً، ${expired?.length ?? 0} انتهت`, "/admin/crm?f=expiring").catch(() => undefined);
  }
  return { reminded: soon?.length ?? 0, expired: expired?.length ?? 0 };
}

/** إشعار المهتمين بـ«المقالات» عند نشر مقال (يشمل المقالات المجدولة عند حلول موعدها) */
export async function runArticleNotify(now = new Date()) {
  const { data, error } = await db()
    .from("articles")
    .select("id, title, excerpt, slug")
    .eq("status", "published")
    .is("notified_at", null)
    .lte("published_at", now.toISOString())
    .order("published_at")
    .limit(3);
  if (error) throw error;
  let sent = 0;
  for (const a of data ?? []) {
    // الحجز أولاً حتى لا يُرسل المقال مرتين
    const { data: claimed } = await db().from("articles").update({ notified_at: now.toISOString() }).eq("id", a.id).is("notified_at", null).select("id");
    if (!claimed?.length) continue;
    sent += await pushToClients({ topic: "articles" }, `📚 ${a.title}`, a.excerpt ?? "", `/blog/${encodeURIComponent(a.slug)}`);
  }
  return { articles: data?.length ?? 0, sent };
}
