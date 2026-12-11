// السيناريوهات (أتمتة مثل n8n، فكرة من Spir): عندما يصل حدث ← إذا تحققت الشروط ← نفّذ أفعالاً.
// هذا الملف تعريفات وتحقق ومطابقة فقط (بدون قاعدة بيانات) حتى تبني منه اللوحة المحرر وتتحقق منه.
import { NEWS_CATEGORIES } from "./categories";
import { PAIRS } from "./pairs";

export type ScenarioTrigger = "news" | "tradingview" | "event" | "signal";
export type FieldType = "number" | "text" | "set" | "enum";
export type ActionType = "post" | "approval" | "notify" | "webhook" | "stop";

export interface FieldDef {
  label: string;
  type: FieldType;
  options?: Record<string, string>;
}

const YES_NO = { yes: "نعم", no: "لا" };

export const SCENARIO_FIELDS: Record<string, FieldDef> = {
  score: { label: "التقييم / الأهمية (0–100)", type: "number" },
  category: { label: "نوع الخبر", type: "set", options: Object.fromEntries(NEWS_CATEGORIES.map((c) => [c.id, c.label])) },
  pairs: { label: "يؤثر على", type: "set", options: Object.fromEntries(Object.entries(PAIRS).map(([k, p]) => [k, `${p.label} (${k})`])) },
  source: { label: "المصدر", type: "text" },
  title: { label: "العنوان", type: "text" },
  breaking: { label: "عاجل", type: "enum", options: YES_NO },
  currency: { label: "العملة (USD, EUR...)", type: "text" },
  impact: { label: "قوة الخبر", type: "enum", options: { high: "قوي", medium: "متوسط", low: "ضعيف" } },
  symbol: { label: "الرمز", type: "text" },
  direction: { label: "الاتجاه", type: "enum", options: { buy: "شراء", sell: "بيع" } },
  origin: {
    label: "مصدر التوصية",
    type: "enum",
    options: { admin: "اللوحة", telegram: "تيليجرام", tradingview: "TradingView", mt5: "MT5", strategy: "بوتات التحليل" },
  },
};

export const SCENARIO_TRIGGERS: Record<ScenarioTrigger, { label: string; fields: string[]; actions: ActionType[] }> = {
  news: { label: "📰 خبر جديد", fields: ["score", "category", "pairs", "source", "title", "breaking"], actions: ["post", "approval", "notify", "webhook", "stop"] },
  tradingview: { label: "📊 تنبيه TradingView", fields: ["title"], actions: ["post", "approval", "notify", "webhook", "stop"] },
  event: { label: "🗓 خبر بالمفكرة (قبل صدوره)", fields: ["score", "currency", "impact", "title"], actions: ["post", "approval", "notify", "webhook", "stop"] },
  signal: { label: "🎯 توصية جديدة", fields: ["symbol", "direction", "origin"], actions: ["notify", "webhook"] },
};

export const SCENARIO_OPS: Record<FieldType, Record<string, string>> = {
  number: { gte: "≥ أكبر أو يساوي", lte: "≤ أصغر أو يساوي", eq: "= يساوي" },
  text: { contains: "يحتوي", not_contains: "لا يحتوي", eq: "يساوي" },
  set: { has: "يشمل", not_has: "لا يشمل" },
  enum: { eq: "يساوي", ne: "لا يساوي" },
};

export const SCENARIO_ACTIONS: Record<ActionType, { label: string; help: string }> = {
  post: { label: "📤 نشر في أماكن محددة", help: "ينشر نسخة في الأماكن المختارة فوراً، مع سطر قبله إن أردت (يتجاوز سياسة النشر)" },
  approval: { label: "⏳ إرسال للموافقة", help: "لا ينشر تلقائياً؛ يصلك في المراجعة وفي تيليجرام" },
  notify: { label: "🔔 تنبيه في تيليجرام", help: "رسالة لمدراء البوت بالخاص" },
  webhook: { label: "🔗 Webhook", help: "يرسل الحدث JSON إلى رابط https (n8n أو Make أو Zapier)" },
  stop: { label: "⛔ إيقاف المعالجة العادية", help: "لا يُنشر بالطريقة العادية (السيناريو تولّاه)" },
};

export interface ScenarioCondition {
  field: string;
  op: string;
  value: string | number;
}

export interface ScenarioAction {
  type: ActionType;
  targets?: string[]; // معرّفات أماكن النشر (post)
  prefix?: string; // سطر قبل المنشور (post)
  text?: string; // نص التنبيه (notify)
  url?: string; // webhook
}

export interface Scenario {
  id: string;
  name: string;
  enabled: boolean;
  trigger: ScenarioTrigger;
  match: "all" | "any";
  conditions: ScenarioCondition[];
  actions: ScenarioAction[];
}

export const MAX_SCENARIOS = 30;

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.|\[?::1\]?$|172\.(1[6-9]|2\d|3[01])\.|.*\.internal$|.*\.local$)/i;
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

/** يتحقق من سيناريو قادم من اللوحة ويرجعه نظيفاً، أو يرمي خطأً بالعربي */
export function validateScenario(input: unknown, destinationIds: string[] = []): Scenario {
  const x = (input ?? {}) as Partial<Scenario>;
  const trigger = x.trigger as ScenarioTrigger;
  const def = SCENARIO_TRIGGERS[trigger];
  if (!def) throw new Error("اختر الحدث");
  const conditions = (Array.isArray(x.conditions) ? x.conditions : []).slice(0, 10).map((c) => {
    if (!def.fields.includes(c.field)) throw new Error("شرط غير مناسب لهذا الحدث");
    const f = SCENARIO_FIELDS[c.field];
    if (!SCENARIO_OPS[f.type][c.op]) throw new Error(`عملية غير صحيحة في شرط «${f.label}»`);
    let value: string | number = f.type === "number" ? Number(c.value) : clean(c.value, 120);
    if (f.type === "number" && !Number.isFinite(value)) throw new Error(`«${f.label}» يجب أن يكون رقماً`);
    if ((f.type === "set" || f.type === "enum") && !f.options?.[String(value)]) throw new Error(`قيمة غير صحيحة في شرط «${f.label}»`);
    if (f.type === "text" && !value) throw new Error(`اكتب قيمة لشرط «${f.label}»`);
    if (c.field === "currency" || c.field === "symbol") value = String(value).toUpperCase();
    return { field: c.field, op: c.op, value };
  });
  const actions = (Array.isArray(x.actions) ? x.actions : []).slice(0, 6).map((a): ScenarioAction => {
    if (!def.actions.includes(a.type)) throw new Error("فعل غير متاح لهذا الحدث");
    if (a.type === "post") {
      const targets = (Array.isArray(a.targets) ? a.targets : []).map((t) => clean(t, 60)).filter((t) => destinationIds.includes(t)).slice(0, 20);
      if (!targets.length) throw new Error("اختر مكان نشر واحداً على الأقل");
      return { type: "post", targets, prefix: clean(a.prefix, 300) };
    }
    if (a.type === "notify") return { type: "notify", text: clean(a.text, 200) };
    if (a.type === "webhook") {
      let u: URL;
      try {
        u = new URL(String(a.url ?? ""));
      } catch {
        throw new Error("رابط الـ Webhook غير صحيح");
      }
      if (u.protocol !== "https:") throw new Error("رابط الـ Webhook يجب أن يبدأ بـ https");
      if (PRIVATE_HOST.test(u.hostname)) throw new Error("رابط الـ Webhook يجب أن يكون لموقع عام");
      return { type: "webhook", url: u.toString().slice(0, 500) };
    }
    return { type: a.type };
  });
  if (!actions.length) throw new Error("أضف فعلاً واحداً على الأقل");
  if (actions.some((a) => a.type === "approval") && actions.some((a) => a.type === "stop")) {
    throw new Error("لا يجتمع «إرسال للموافقة» مع «إيقاف المعالجة»");
  }
  return {
    id: /^[a-z0-9]{6,16}$/.test(String(x.id ?? "")) ? String(x.id) : Math.random().toString(36).slice(2, 10),
    name: clean(x.name, 60) || "سيناريو بدون اسم",
    enabled: x.enabled !== false,
    trigger,
    match: x.match === "any" ? "any" : "all",
    conditions,
    actions,
  };
}

export type ScenarioFields = Record<string, string | number | string[] | null | undefined>;

function testCondition(c: ScenarioCondition, fields: ScenarioFields): boolean {
  const f = SCENARIO_FIELDS[c.field];
  const v = fields[c.field];
  if (!f) return false;
  if (f.type === "number") {
    const n = Number(v);
    if (v === null || v === undefined || !Number.isFinite(n)) return false;
    const want = Number(c.value);
    return c.op === "gte" ? n >= want : c.op === "lte" ? n <= want : n === want;
  }
  if (f.type === "set") {
    const has = (Array.isArray(v) ? v : []).includes(String(c.value));
    return c.op === "has" ? has : !has;
  }
  if (f.type === "enum") return c.op === "eq" ? String(v ?? "") === String(c.value) : String(v ?? "") !== String(c.value);
  const t = String(v ?? "").toLowerCase();
  const q = String(c.value).toLowerCase();
  return c.op === "contains" ? t.includes(q) : c.op === "not_contains" ? !t.includes(q) : t === q;
}

export function scenarioMatches(sc: Scenario, fields: ScenarioFields): boolean {
  if (!sc.conditions.length) return true;
  return sc.match === "any" ? sc.conditions.some((c) => testCondition(c, fields)) : sc.conditions.every((c) => testCondition(c, fields));
}

export interface ScenarioLogEntry {
  at: string;
  id: string;
  name: string;
  trigger: ScenarioTrigger;
  title: string;
  actions: ActionType[];
  error: string | null;
}
