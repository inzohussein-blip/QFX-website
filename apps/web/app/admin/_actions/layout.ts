"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { layoutKey, normalizeLayout, type LayoutItem } from "@/lib/admin/dashboard-layout";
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
