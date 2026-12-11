"use server";

import { SETTINGS_KEYS, type SettingsKey } from "@qfx/shared";
import { revalidatePath, revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache-tags";
import type { ActionResult } from "@/components/admin/ui";
import { audit, requireRole } from "@/lib/admin/session";
import { cleanSection } from "@/lib/admin/validate-settings";
import { readingMinutes, sanitizeRichHtml, slugify } from "@/lib/sanitize";

/** استرجاع نسخة: الإعدادات (كل الأقسام بعد التحقق) + تنبيهات الأسعار + المقالات والروابط غير الموجودة (لا تُستبدل الموجودة) */
export async function restoreBackupAction(json: string): Promise<ActionResult> {
  const ctx = await requireRole("admin");
  let data: {
    app?: string;
    settings?: Record<string, unknown>;
    price_alerts?: Record<string, unknown>[];
    articles?: Record<string, unknown>[];
    tracked_links?: Record<string, unknown>[];
  };
  try {
    data = JSON.parse(json);
  } catch {
    return { ok: false, message: "الملف ليس JSON صالحاً" };
  }
  if (data.app !== "qfx-admin") return { ok: false, message: "هذا ليس ملف نسخة من لوحة QFX" };
  const restored: string[] = [];
  for (const [key, value] of Object.entries(data.settings ?? {})) {
    if (!SETTINGS_KEYS.includes(key as SettingsKey)) continue;
    try {
      const clean = cleanSection(key as SettingsKey, value);
      const { data: ex } = await ctx.db.from("settings").select("key").eq("key", key).maybeSingle();
      const { error } = ex ? await ctx.db.from("settings").update({ value: clean }).eq("key", key) : await ctx.db.from("settings").insert({ key, value: clean });
      if (!error) restored.push(key);
    } catch (e) {
      return { ok: false, message: `القسم ${key}: ${e instanceof Error ? e.message : "غير صالح"}` };
    }
  }
  let alerts = 0;
  for (const a of (data.price_alerts ?? []).slice(0, 100)) {
    const row = { symbol: a.symbol, direction: a.direction, price: a.price, note: a.note ?? null, repeat: Boolean(a.repeat), cooldown_min: a.cooldown_min ?? 60, active: Boolean(a.active) };
    const { error } = await ctx.db.from("price_alerts").insert(row);
    if (!error) alerts++;
  }
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  let articles = 0;
  for (const a of (data.articles ?? []).slice(0, 1000)) {
    const slug = slugify(str(a.slug, 120));
    const title = str(a.title, 200);
    if (slug.length < 2 || title.length < 3) continue;
    const { data: ex } = await ctx.db.from("articles").select("id").eq("slug", slug).maybeSingle();
    if (ex) continue;
    const body = sanitizeRichHtml(str(a.body_html, 200000));
    const status = ["draft", "published", "archived"].includes(a.status as string) ? (a.status as string) : "draft";
    const { error } = await ctx.db.from("articles").insert({
      slug,
      title,
      excerpt: str(a.excerpt, 400) || null,
      body_html: body,
      cover_url: /^https?:\/\//.test(str(a.cover_url, 500)) ? str(a.cover_url, 500) : null,
      category: str(a.category, 40) || "تعليم",
      tags: Array.isArray(a.tags) ? a.tags.filter((t): t is string => typeof t === "string").slice(0, 12) : [],
      status,
      featured: Boolean(a.featured),
      seo_title: str(a.seo_title, 120) || null,
      seo_description: str(a.seo_description, 300) || null,
      reading_minutes: readingMinutes(body),
      author_name: str(a.author_name, 80) || null,
      published_at: typeof a.published_at === "string" ? a.published_at : null,
      // المقالات المسترجعة لا تُرسل إشعاراً للعملاء من جديد
      notified_at: new Date().toISOString(),
    });
    if (!error) articles++;
  }
  let links = 0;
  for (const l of (data.tracked_links ?? []).slice(0, 500)) {
    const code = str(l.code, 40).toLowerCase();
    const target = str(l.target_url, 1000);
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(code) || !/^https?:\/\//.test(target)) continue;
    const { data: ex } = await ctx.db.from("tracked_links").select("id").eq("code", code).maybeSingle();
    if (ex) continue;
    const { error } = await ctx.db.from("tracked_links").insert({
      code,
      kind: l.kind === "ref" ? "ref" : "go",
      target_url: target,
      label: str(l.label, 120),
      channel: str(l.channel, 40) || "other",
      active: l.active !== false,
    });
    if (!error) links++;
  }
  await audit(ctx, "backup.restore", `${restored.length} أقسام، ${alerts} تنبيه، ${articles} مقال، ${links} رابط`);
  for (const t of Object.values(TAGS)) revalidateTag(t, { expire: 0 });
  revalidatePath("/", "layout");
  return { ok: true, message: `تم استرجاع ${restored.length} قسم إعدادات، ${alerts} تنبيه سعر، ${articles} مقال، ${links} رابط ✅` };
}
