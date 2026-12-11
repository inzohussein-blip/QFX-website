"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { layoutKey, normalizeLayout, prefsKey, type LayoutItem } from "@/lib/admin/dashboard-layout";
import { requireRole } from "@/lib/admin/session";

/** يحفظ ترتيب بطاقات «نظرة عامة» للعضو الحالي فقط (أي دور، حتى المشاهد) */
export async function saveLayoutAction(layout: LayoutItem[] | null): Promise<ActionResult> {
  const ctx = await requireRole("viewer");
  const key = layoutKey(ctx.user.id);
  const { error } = layout
    ? await ctx.db.from("settings").upsert({ key, value: normalizeLayout(layout), updated_by: ctx.demo ? null : ctx.user.id }, { onConflict: "key" })
    : await ctx.db.from("settings").delete().eq("key", key);
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin");
  return { ok: true, message: layout ? "تم حفظ ترتيب اللوحة ✅" : "رجعت اللوحة للترتيب الافتراضي" };
}

export interface AdminPrefs {
  simple: boolean;
}

/** تفضيلات العضو الحالي في اللوحة (الوضع البسيط...) */
export async function savePrefsAction(prefs: AdminPrefs): Promise<ActionResult> {
  const ctx = await requireRole("viewer");
  const key = prefsKey(ctx.user.id);
  const { error } = await ctx.db.from("settings").upsert({ key, value: { simple: Boolean(prefs.simple) }, updated_by: ctx.demo ? null : ctx.user.id }, { onConflict: "key" });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: prefs.simple ? "الوضع البسيط مفعّل" : "الوضع الكامل" };
}
