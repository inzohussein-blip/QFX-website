"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { TAGS } from "@/lib/cache-tags";
import { normalizeContent, type SiteContent } from "@/config/site-content";
import { audit, getAdminContext } from "@/lib/admin/session";
import { CONTENT_KEY } from "@/lib/site-settings";
import { getStaffSession } from "@/lib/auth/staff";
import { isDbConfigured } from "@/lib/db";

/** هل الزائر الحالي من الفريق (محرر أو مدير)؟ — لتفعيل وضع التعديل المباشر، بدون أي تحويل */
export async function canEditSiteAction(): Promise<boolean> {
  if (!isDbConfigured) return true; // وضع المعاينة
  const s = await getStaffSession();
  return Boolean(s && !s.pendingMfa && (s.user.role === "admin" || s.user.role === "editor"));
}

/** يحفظ محتوى الموقع (المحرر والمدير) ويعيد بناء الصفحات */
export async function saveSiteContentAction(content: SiteContent): Promise<{ ok: boolean; message: string }> {
  if (!(await canEditSiteAction())) return { ok: false, message: "ليست لديك صلاحية تعديل الموقع" };
  const ctx = await getAdminContext();
  if (!ctx || ctx.role === "viewer") return { ok: false, message: "ليست لديك صلاحية تعديل الموقع" };
  const value = normalizeContent(content);
  const { data: existing } = await ctx.db.from("settings").select("key").eq("key", CONTENT_KEY).maybeSingle();
  const { error } = existing
    ? await ctx.db.from("settings").update({ value, updated_by: ctx.demo ? null : ctx.user.id }).eq("key", CONTENT_KEY)
    : await ctx.db.from("settings").insert({ key: CONTENT_KEY, value, updated_by: ctx.demo ? null : ctx.user.id });
  if (error) return { ok: false, message: error.message };
  await audit(ctx, "site.content.save", null, { sections: value.sections.filter((s) => s.visible).map((s) => s.id) });
  revalidateTag(TAGS.site, { expire: 0 });
  revalidatePath("/", "layout");
  return { ok: true, message: "تم حفظ محتوى الموقع ✅" };
}
