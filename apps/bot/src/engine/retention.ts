import { db } from "../db";

/**
 * تنظيف يومي يبقي قاعدة البيانات صغيرة (أقل تخزين وذاكرة = أقل تكلفة على Railway):
 * - المنشورات المرفوضة/المفلترة/المكررة بعد 7 أيام، وسجل المنشورات المنشورة/الفاشلة بعد 6 أشهر
 * - أحداث المفكرة الاقتصادية بعد 45 يوماً، والأخبار بعد 3 أشهر
 * - سجل النشاط بعد 90 يوماً، ونقرات الروابط بعد 6 أشهر، ونتائج الاختبار الخلفي بعد 30 يوماً
 * - تنبيهات العملاء المنفّذة (غير النشطة) بعد 30 يوماً، وعدّادات حد المحاولات المنتهية
 * - أجهزة العملاء غير المستخدمة منذ 6 أشهر
 * - حسابات العملاء المجانية غير المستخدمة منذ 12 شهراً (كما تنص سياسة الخصوصية) — أجهزتهم وتعليقاتهم تُحذف معها
 * الحذف بالدفعات عبر شروط زمنية مفهرسة، فلا يثقل القاعدة.
 */
const DAY = 86_400_000;
const ago = (now: Date, days: number) => new Date(now.getTime() - days * DAY).toISOString();

/** مدد الاحتفاظ بالأيام (مكان واحد لتعديلها) */
export const RETENTION_DAYS = {
  junkPosts: 7,
  posts: 180,
  calendar: 45,
  news: 90,
  auditLog: 90,
  linkClicks: 180,
  backtests: 30,
  firedMemberAlerts: 30,
  idleDevices: 180,
  idleFreeClients: 365,
} as const;

export async function runRetention(now = new Date()) {
  const R = RETENTION_DAYS;
  const out: Record<string, number | string> = {};
  const del = async (key: string, q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    const { count, error } = await q;
    out[key] = error ? `error: ${error.message}` : (count ?? 0);
  };
  await del("junk_posts", db().from("posts").delete({ count: "exact" }).in("status", ["filtered", "duplicate", "rejected"]).lt("created_at", ago(now, R.junkPosts)));
  await del("posts", db().from("posts").delete({ count: "exact" }).in("status", ["published", "partial", "failed"]).lt("created_at", ago(now, R.posts)));
  await del("calendar", db().from("news").delete({ count: "exact" }).eq("kind", "calendar").lt("created_at", ago(now, R.calendar)));
  await del("news", db().from("news").delete({ count: "exact" }).neq("kind", "calendar").lt("created_at", ago(now, R.news)));
  await del("audit_log", db().from("audit_log").delete({ count: "exact" }).lt("created_at", ago(now, R.auditLog)));
  await del("link_clicks", db().from("link_clicks").delete({ count: "exact" }).lt("created_at", ago(now, R.linkClicks)));
  await del("backtests", db().from("backtests").delete({ count: "exact" }).lt("created_at", ago(now, R.backtests)));
  await del("idle_devices", db().from("client_devices").delete({ count: "exact" }).lt("last_seen_at", ago(now, R.idleDevices)));
  const idle = ago(now, R.idleFreeClients);
  await del("idle_clients", db().from("leads").delete({ count: "exact" }).eq("plan", "free").lt("last_seen_at", idle));
  await del("idle_clients_never_seen", db().from("leads").delete({ count: "exact" }).eq("plan", "free").is("last_seen_at", null).lt("created_at", idle));
  await del("fired_member_alerts", db().from("member_alerts").delete({ count: "exact" }).eq("active", false).lt("triggered_at", ago(now, R.firedMemberAlerts)));
  await del("rate_hits", db().from("rate_hits").delete({ count: "exact" }).lt("reset_at", now.toISOString()));
  return out;
}
