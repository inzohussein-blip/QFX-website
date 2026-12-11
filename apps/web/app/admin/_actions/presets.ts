"use server";

import { deepMerge, SETTINGS_KEYS, type SettingsKey } from "@qfx/shared";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { callBot } from "@/lib/admin/bot-api";
import { audit, requireRole, type AdminContext } from "@/lib/admin/session";
import { loadAdminSettings, loadState } from "@/lib/admin/settings";
import { loadHistory, writeSetting } from "@/lib/admin/settings-history";
import { BUILTIN_PRESETS, type SavedPreset } from "@/lib/admin/settings-presets";
import { cleanSection } from "@/lib/admin/validate-settings";

const PRESETS_KEY = "state.presets";
const MAX_PRESETS = 10;
const msg = (e: unknown) => (e instanceof Error ? e.message : "قيمة غير صالحة");

async function done(ctx: AdminContext) {
  if (!ctx.demo) await callBot("/settings/invalidate", "POST", {}, 8000);
  revalidatePath("/admin", "layout");
}

/** يطبّق مجموعة أقسام (دمج فوق الحالي ثم تحقق) ويسجل كل قسم تغيّر */
async function applyValues(ctx: AdminContext, values: { [K in SettingsKey]?: unknown }, note: string, merge: boolean) {
  const current = await loadAdminSettings(ctx);
  const keys = (Object.keys(values) as SettingsKey[]).filter((k) => SETTINGS_KEYS.includes(k));
  // نتحقق من كل الأقسام أولاً حتى لا يُطبّق نصف القالب
  const cleaned = keys.map((k) => {
    const v = merge ? deepMerge(current[k], values[k]) : values[k];
    return [k, k === "scenarios" ? v : cleanSection(k, v)] as const;
  });
  for (const [k, v] of cleaned) await writeSetting(ctx, k, v, note);
  return keys.length;
}

export async function applyBuiltinPresetAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const p = BUILTIN_PRESETS.find((x) => x.id === id);
  if (!p) return { ok: false, message: "قالب غير معروف" };
  try {
    await applyValues(ctx, p.patch, `قالب: ${p.name}`, true);
  } catch (e) {
    return { ok: false, message: msg(e) };
  }
  await audit(ctx, "settings.preset", p.name);
  await done(ctx);
  return { ok: true, message: `طُبّق «${p.name}» ✅ — يمكنك التراجع من سجل التغييرات` };
}

export async function savePresetAction(name: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const clean = name.trim().slice(0, 40);
  if (!clean) return { ok: false, message: "اكتب اسماً للقالب" };
  const list = await loadState<SavedPreset[]>(ctx, "presets", []);
  if (list.length >= MAX_PRESETS) return { ok: false, message: `أقصى شيء ${MAX_PRESETS} قوالب — احذف واحداً أولاً` };
  const s = await loadAdminSettings(ctx);
  // قنوات النشر لا تدخل بالقالب حتى لا يغيّر مكان النشر بالخطأ
  const values = Object.fromEntries(SETTINGS_KEYS.filter((k) => k !== "destinations").map((k) => [k, s[k]]));
  const preset: SavedPreset = { id: Math.random().toString(36).slice(2, 10), name: clean, at: new Date().toISOString(), by: ctx.user.name || ctx.user.email, values };
  const { error } = await ctx.db.from("settings").upsert({ key: PRESETS_KEY, value: [preset, ...list], updated_by: ctx.demo ? null : ctx.user.id }, { onConflict: "key" });
  if (error) return { ok: false, message: error.message };
  await audit(ctx, "settings.preset_save", clean);
  revalidatePath("/admin/settings");
  return { ok: true, message: `حُفظ القالب «${clean}» ✅` };
}

export async function applySavedPresetAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const p = (await loadState<SavedPreset[]>(ctx, "presets", [])).find((x) => x.id === id);
  if (!p) return { ok: false, message: "القالب غير موجود" };
  try {
    await applyValues(ctx, p.values, `قالب: ${p.name}`, false);
  } catch (e) {
    return { ok: false, message: msg(e) };
  }
  await audit(ctx, "settings.preset", p.name);
  await done(ctx);
  return { ok: true, message: `رجعت الإعدادات لقالب «${p.name}» ✅` };
}

export async function deletePresetAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const list = await loadState<SavedPreset[]>(ctx, "presets", []);
  const { error } = await ctx.db.from("settings").upsert({ key: PRESETS_KEY, value: list.filter((x) => x.id !== id), updated_by: ctx.demo ? null : ctx.user.id }, { onConflict: "key" });
  if (error) return { ok: false, message: error.message };
  revalidatePath("/admin/settings");
  return { ok: true, message: "حُذف القالب" };
}

/** يرجّع قسماً لقيمته قبل تغيير معيّن من السجل */
export async function restoreHistoryAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const e = (await loadHistory(ctx)).find((x) => x.id === id);
  if (!e) return { ok: false, message: "التغيير غير موجود بالسجل" };
  try {
    if (e.before === null) {
      // القسم لم يكن محفوظاً قبلها: نرجعه للافتراضي
      await ctx.db.from("settings").delete().eq("key", e.key);
    } else {
      await applyValues(ctx, { [e.key]: e.before }, "استرجاع من السجل", false);
    }
  } catch (err) {
    return { ok: false, message: msg(err) };
  }
  await audit(ctx, "settings.restore", e.key);
  await done(ctx);
  return { ok: true, message: "رجع القسم لقيمته السابقة ✅" };
}
