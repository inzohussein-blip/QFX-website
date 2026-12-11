import "server-only";
import type { SettingsKey } from "@qfx/shared";
import type { HistoryEntry } from "./settings-presets";
import type { AdminContext } from "./session";

const HISTORY_KEY = "state.settings_history";
const MAX_HISTORY = 60;

export async function loadHistory(ctx: AdminContext): Promise<HistoryEntry[]> {
  const { data } = await ctx.db.from("settings").select("value").eq("key", HISTORY_KEY).maybeSingle();
  return Array.isArray(data?.value) ? (data.value as HistoryEntry[]) : [];
}

/** يكتب قسم إعدادات ويحفظ قيمته السابقة في سجل التغييرات (للاسترجاع) */
export async function writeSetting(ctx: AdminContext, key: SettingsKey, value: unknown, note: string | null = null) {
  const { data: existing } = await ctx.db.from("settings").select("key, value").eq("key", key).maybeSingle();
  const by = ctx.demo ? null : ctx.user.id;
  const { error } = existing
    ? await ctx.db.from("settings").update({ value, updated_by: by }).eq("key", key)
    : await ctx.db.from("settings").insert({ key, value, updated_by: by });
  if (error) throw new Error(error.message);
  if (existing && JSON.stringify(existing.value) === JSON.stringify(value)) return;
  const entry: HistoryEntry = {
    id: Math.random().toString(36).slice(2, 10),
    at: new Date().toISOString(),
    key,
    by: ctx.user.name || ctx.user.email,
    note,
    before: existing ? existing.value : null,
  };
  const list = [entry, ...(await loadHistory(ctx))].slice(0, MAX_HISTORY);
  await ctx.db.from("settings").upsert({ key: HISTORY_KEY, value: list, updated_by: by }, { onConflict: "key" });
}
