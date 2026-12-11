"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { normalizeLinks, type SiteLinks } from "@/config/site-links";
import { audit, requireRole } from "@/lib/admin/session";
import { TAGS } from "@/lib/cache-tags";
import { LINKS_KEY } from "@/lib/site-settings";

/** يحفظ روابط الوكالة وقنوات التواصل (المحرر والمدير) ويعيد بناء صفحات الموقع */
export async function saveSiteLinksAction(input: SiteLinks): Promise<ActionResult & { value?: SiteLinks }> {
  const ctx = await requireRole("editor");
  const value = normalizeLinks(input);
  const { data: existing } = await ctx.db.from("settings").select("key").eq("key", LINKS_KEY).maybeSingle();
  const { error } = existing
    ? await ctx.db.from("settings").update({ value, updated_by: ctx.demo ? null : ctx.user.id }).eq("key", LINKS_KEY)
    : await ctx.db.from("settings").insert({ key: LINKS_KEY, value, updated_by: ctx.demo ? null : ctx.user.id });
  if (error) return { ok: false, message: error.message };
  await audit(ctx, "site.links.save", null, { filled: Object.entries(value).filter(([, v]) => v).map(([k]) => k) });
  revalidateTag(TAGS.site, { expire: 0 });
  revalidatePath("/", "layout");
  return { ok: true, message: "تم حفظ الروابط وتحديث الموقع ✅", value };
}
