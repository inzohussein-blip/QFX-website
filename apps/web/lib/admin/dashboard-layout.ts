// تخطيط «نظرة عامة» لكل عضو: ترتيب البطاقات وحجمها وإخفاؤها (يُحفظ في state.layout_<id>)
export type WidgetSize = "s" | "m" | "l" | "f";

export const WIDGETS = {
  kpis: { label: "الأرقام الرئيسية", size: "f" },
  chart: { label: "آخر 7 أيام", size: "l" },
  upcoming: { label: "المواعيد القادمة", size: "s" },
  top_views: { label: "الأكثر مشاهدة", size: "m" },
  avg_views: { label: "متوسط المشاهدات لكل نوع", size: "m" },
  recent: { label: "آخر ما حدث بالبوت", size: "m" },
  activity: { label: "آخر نشاط الفريق", size: "m" },
  sources: { label: "المصادر اليوم", size: "m" },
  scenarios: { label: "آخر تشغيلات السيناريوهات", size: "m" },
} as const satisfies Record<string, { label: string; size: WidgetSize }>;

export type WidgetId = keyof typeof WIDGETS;
export const SIZE_LABEL: Record<WidgetSize, string> = { s: "ثلث", m: "نصف", l: "ثلثان", f: "كامل" };
export const SIZE_ORDER: WidgetSize[] = ["s", "m", "l", "f"];

export interface LayoutItem {
  id: WidgetId;
  size: WidgetSize;
  hidden: boolean;
}

export const DEFAULT_LAYOUT: LayoutItem[] = (Object.keys(WIDGETS) as WidgetId[]).map((id) => ({
  id,
  size: WIDGETS[id].size,
  hidden: id === "sources" || id === "scenarios",
}));

/** ينظّف التخطيط المحفوظ: يحذف المجهول والمكرر ويضيف البطاقات الجديدة في آخره */
export function normalizeLayout(raw: unknown): LayoutItem[] {
  const out: LayoutItem[] = [];
  const seen = new Set<string>();
  for (const it of Array.isArray(raw) ? raw : []) {
    const id = (it as LayoutItem)?.id;
    if (typeof id !== "string" || !(id in WIDGETS) || seen.has(id)) continue;
    seen.add(id);
    const size = SIZE_ORDER.includes((it as LayoutItem).size) ? (it as LayoutItem).size : WIDGETS[id as WidgetId].size;
    out.push({ id: id as WidgetId, size, hidden: Boolean((it as LayoutItem).hidden) });
  }
  for (const d of DEFAULT_LAYOUT) if (!seen.has(d.id)) out.push({ ...d });
  return out;
}

export const layoutKey = (userId: string) => `state.layout_${userId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40)}`;
export const prefsKey = (userId: string) => `state.prefs_${userId.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40)}`;

/**
 * الوضع البسيط: ما اختاره العضو إن وُجد، وإلا يكون مفعّلاً تلقائياً لغير المدير
 * (المحرر والمشاهد يرون الصفحات الأساسية والقوالب الجاهزة فقط، ويمكنهم إطفاؤه).
 */
export function isSimpleMode(prefs: unknown, role: "admin" | "editor" | "viewer"): boolean {
  const v = (prefs as { simple?: unknown } | null | undefined)?.simple;
  return typeof v === "boolean" ? v : role !== "admin";
}
