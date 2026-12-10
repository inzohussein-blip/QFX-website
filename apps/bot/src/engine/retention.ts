import { db } from "../db";

/**
 * تنظيف يومي يبقي قاعدة البيانات صغيرة (أقل تخزين = أقل تكلفة على Railway):
 * - المنشورات المرفوضة/المفلترة/المكررة بعد 30 يوماً (لا قيمة لها بعد المراجعة)
 * - أحداث المفكرة الاقتصادية بعد 120 يوماً، والأخبار بعد سنة
 * - سجل النشاط بعد 180 يوماً، ونقرات الروابط بعد 365 يوماً
 * - حسابات العملاء المجانية غير المستخدمة منذ 24 شهراً (كما تنص سياسة الخصوصية) — أجهزتهم وتعليقاتهم تُحذف معها
 * الحذف بالدفعات عبر شروط زمنية مفهرسة، فلا يثقل القاعدة.
 */
const DAY = 86_400_000;
const ago = (now: Date, days: number) => new Date(now.getTime() - days * DAY).toISOString();

export async function runRetention(now = new Date()) {
  const out: Record<string, number | string> = {};
  const del = async (key: string, q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => {
    const { count, error } = await q;
    out[key] = error ? `error: ${error.message}` : (count ?? 0);
  };
  await del("posts", db().from("posts").delete({ count: "exact" }).in("status", ["filtered", "duplicate", "rejected"]).lt("created_at", ago(now, 30)));
  await del("calendar", db().from("news").delete({ count: "exact" }).eq("kind", "calendar").lt("created_at", ago(now, 120)));
  await del("news", db().from("news").delete({ count: "exact" }).neq("kind", "calendar").lt("created_at", ago(now, 365)));
  await del("audit_log", db().from("audit_log").delete({ count: "exact" }).lt("created_at", ago(now, 180)));
  // الجدول يُضاف مع الروابط المتتبَّعة؛ إن لم يوجد يُسجَّل الخطأ فقط
  await del("link_clicks", db().from("link_clicks").delete({ count: "exact" }).lt("created_at", ago(now, 365)));
  const idle = ago(now, 730);
  await del("idle_clients", db().from("leads").delete({ count: "exact" }).eq("plan", "free").lt("last_seen_at", idle));
  await del("idle_clients_never_seen", db().from("leads").delete({ count: "exact" }).eq("plan", "free").is("last_seen_at", null).lt("created_at", idle));
  return out;
}
