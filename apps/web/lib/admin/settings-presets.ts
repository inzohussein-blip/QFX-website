// قوالب إعدادات جاهزة: كل قالب يغيّر حقولاً محددة فقط ويترك الباقي كما هو
import { DEFAULT_SETTINGS, type BotSettings, type SettingsKey } from "@qfx/shared";

type Patch = { [K in SettingsKey]?: unknown };

export interface BuiltinPreset {
  id: string;
  name: string;
  desc: string;
  patch: Patch;
}

const policyAll = (mode: "approval") =>
  Object.fromEntries(Object.keys(DEFAULT_SETTINGS.policy).map((k) => [k, { mode }])) as Partial<BotSettings["policy"]>;

export const BUILTIN_PRESETS: BuiltinPreset[] = [
  {
    id: "calm",
    name: "🌙 هادئ — المهم فقط",
    desc: "أخبار أقل (3 كل نصف ساعة)، تنشر تلقائياً فوق 80 فقط، وإشعارات العملاء للمهم فقط",
    patch: { news: { max_per_run: 3, interval_min: 30, push_mode: "important" }, policy: { news: { mode: "score", auto: 80, approve: 55 } } },
  },
  {
    id: "balanced",
    name: "⚖️ متوازن (الافتراضي)",
    desc: "يرجّع إعدادات كمية الأخبار وسياسة نشرها للقيم الأصلية",
    patch: {
      news: { max_per_run: DEFAULT_SETTINGS.news.max_per_run, interval_min: DEFAULT_SETTINGS.news.interval_min, push_mode: DEFAULT_SETTINGS.news.push_mode },
      policy: { news: DEFAULT_SETTINGS.policy.news },
    },
  },
  {
    id: "busy",
    name: "🔥 نشط — أخبار أكثر",
    desc: "حتى 8 أخبار كل 10 دقائق، وتنشر تلقائياً من تقييم 55",
    patch: { news: { max_per_run: 8, interval_min: 10 }, policy: { news: { mode: "score", auto: 55, approve: 30 } } },
  },
  {
    id: "approve_all",
    name: "✋ كل شيء بموافقتي",
    desc: "الأخبار وTradingView والأجندة وتنبيهات الأسعار تنتظر موافقتك قبل النشر",
    patch: { policy: policyAll("approval") },
  },
  {
    id: "holiday",
    name: "🏖 عطلة — أوقف النشر التلقائي",
    desc: "يوقف النشر التلقائي مؤقتاً؛ كل جديد ينتظر موافقتك. رجّعه بـ«متوازن» أو من «عام»",
    patch: { general: { paused: true } },
  },
];

export const SECTION_LABEL: Partial<Record<SettingsKey, string>> = {
  general: "عام",
  destinations: "قنوات النشر",
  policy: "سياسة النشر",
  rules: "القواعد",
  news: "الأخبار والمصادر",
  news_style: "شكل الخبر",
  calendar: "الأجندة",
  greetings: "التحيات",
  weekly: "ملخص الأسبوع",
  templates: "القوالب",
  holidays: "العطل",
  tradingview: "TradingView",
  outlook: "نظرة الأسبوع",
  event_results: "نتائج الأخبار",
  views: "المشاهدات",
  mt5: "MT5",
  scenarios: "السيناريوهات",
  strategies: "بوتات التحليل",
};

export interface HistoryEntry {
  id: string;
  at: string;
  key: SettingsKey;
  by: string;
  note: string | null;
  before: unknown;
}

export interface SavedPreset {
  id: string;
  name: string;
  at: string;
  by: string;
  values: Patch;
}
