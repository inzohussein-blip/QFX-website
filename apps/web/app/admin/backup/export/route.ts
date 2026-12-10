import { NextResponse } from "next/server";
import { audit, getAdminContext } from "@/lib/admin/session";

/**
 * نسخة احتياطية JSON: الإعدادات، تنبيهات الأسعار، التوصيات، العملاء، المقالات، الأخبار، الروابط المتتبَّعة.
 * بدون أسرار: المفاتيح في متغيرات البيئة، وبصمات رموز الاستعادة لا تُصدَّر.
 */
export async function GET() {
  const ctx = await getAdminContext();
  if (!ctx || ctx.role !== "admin") return new NextResponse("Forbidden", { status: 403 });
  const [settings, alerts, signals, leads, articles, news, links] = await Promise.all([
    ctx.db.from("settings").select("key, value").not("key", "like", "state.%"),
    ctx.db.from("price_alerts").select("symbol, direction, price, note, repeat, cooldown_min, active"),
    ctx.db.from("signals").select("*").order("created_at"),
    ctx.db.from("leads").select("*").order("created_at"),
    ctx.db.from("articles").select("slug, title, excerpt, body_html, cover_url, category, tags, status, featured, seo_title, seo_description, reading_minutes, author_name, published_at, created_at").order("created_at"),
    ctx.db.from("news").select("*").neq("kind", "calendar").order("created_at"),
    ctx.db.from("tracked_links").select("code, kind, target_url, label, channel, active, created_at").order("created_at"),
  ]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const safeLeads = (leads.data ?? []).map(({ recovery_hash, recovery_expires, recovery_tries, ...l }) => l);
  const body = {
    app: "qfx-admin",
    version: 1,
    exported_at: new Date().toISOString(),
    settings: Object.fromEntries((settings.data ?? []).map((r) => [r.key, r.value])),
    price_alerts: alerts.data ?? [],
    signals: signals.data ?? [],
    leads: safeLeads,
    articles: articles.data ?? [],
    news: news.data ?? [],
    tracked_links: links.data ?? [],
  };
  const at = new Date().toISOString();
  const { data: ex } = await ctx.db.from("settings").select("key").eq("key", "state.backup").maybeSingle();
  if (ex) await ctx.db.from("settings").update({ value: { at } }).eq("key", "state.backup");
  else await ctx.db.from("settings").insert({ key: "state.backup", value: { at } });
  await audit(ctx, "backup.export", `${(signals.data ?? []).length} توصية، ${safeLeads.length} عميل، ${(articles.data ?? []).length} مقال`);
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="qfx-backup-${at.slice(0, 10)}.json"` },
  });
}
