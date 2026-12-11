"use server";

import { MAX_SCENARIOS, validateScenario, type Scenario } from "@qfx/shared";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { callBot } from "@/lib/admin/bot-api";
import { audit, requireRole, type AdminContext } from "@/lib/admin/session";
import { loadAdminSettings } from "@/lib/admin/settings";

async function store(ctx: AdminContext, list: Scenario[]) {
  const { data: existing } = await ctx.db.from("settings").select("key").eq("key", "scenarios").maybeSingle();
  const { error } = existing
    ? await ctx.db.from("settings").update({ value: list, updated_by: ctx.demo ? null : ctx.user.id }).eq("key", "scenarios")
    : await ctx.db.from("settings").insert({ key: "scenarios", value: list, updated_by: ctx.demo ? null : ctx.user.id });
  if (error) throw new Error(error.message);
  if (!ctx.demo) await callBot("/settings/invalidate", "POST", {}, 8000);
  revalidatePath("/admin/scenarios");
}

export async function saveScenarioAction(input: Scenario): Promise<ActionResult & { id?: string }> {
  const ctx = await requireRole("editor");
  const s = await loadAdminSettings(ctx);
  let sc: Scenario;
  try {
    sc = validateScenario(input, s.destinations.map((d) => d.id));
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "قيمة غير صالحة" };
  }
  const list = [...s.scenarios];
  const i = list.findIndex((x) => x.id === sc.id);
  if (i >= 0) list[i] = sc;
  else if (list.length >= MAX_SCENARIOS) return { ok: false, message: `الحد الأقصى ${MAX_SCENARIOS} سيناريو` };
  else list.push(sc);
  try {
    await store(ctx, list);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "تعذّر الحفظ" };
  }
  await audit(ctx, "scenario.save", sc.name);
  return { ok: true, message: "تم الحفظ ✅ — يعمل خلال دقيقة", id: sc.id };
}

export async function toggleScenarioAction(id: string, enabled: boolean): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const s = await loadAdminSettings(ctx);
  const sc = s.scenarios.find((x) => x.id === id);
  if (!sc) return { ok: false, message: "غير موجود" };
  await store(ctx, s.scenarios.map((x) => (x.id === id ? { ...x, enabled } : x)));
  await audit(ctx, enabled ? "scenario.enable" : "scenario.disable", sc.name);
  return { ok: true, message: enabled ? "تم التفعيل" : "تم الإيقاف" };
}

export async function deleteScenarioAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const s = await loadAdminSettings(ctx);
  const sc = s.scenarios.find((x) => x.id === id);
  if (!sc) return { ok: false, message: "غير موجود" };
  await store(ctx, s.scenarios.filter((x) => x.id !== id));
  await audit(ctx, "scenario.delete", sc.name);
  return { ok: true, message: "تم الحذف" };
}

/** ينقل السيناريو للأعلى/الأسفل (الترتيب = ترتيب التنفيذ) */
export async function moveScenarioAction(id: string, dir: -1 | 1): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const s = await loadAdminSettings(ctx);
  const list = [...s.scenarios];
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return { ok: false, message: "" };
  [list[i], list[j]] = [list[j], list[i]];
  await store(ctx, list);
  return { ok: true, message: "" };
}
