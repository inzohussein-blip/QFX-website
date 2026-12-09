/** مواضيع الإشعارات التي يختارها العميل من تطبيق الويب */
export const CONTENT_TOPICS = [
  { id: "signals", label: "التوصيات", hint: "دخول وتحديثات الصفقات" },
  { id: "news", label: "الأخبار العاجلة", hint: "أهم أخبار الأسواق" },
  { id: "event_alert", label: "المفكرة الاقتصادية", hint: "تنبيه قبل الأحداث ونتائجها" },
  { id: "articles", label: "المقالات والتحليلات", hint: "عند نشر مقال جديد" },
] as const;

export const MARKET_TOPICS = [
  { id: "forex", label: "العملات" },
  { id: "gold", label: "الذهب" },
  { id: "oil", label: "النفط" },
  { id: "indices", label: "المؤشرات" },
  { id: "crypto", label: "الكريبتو" },
] as const;

export type TopicId = (typeof CONTENT_TOPICS)[number]["id"] | (typeof MARKET_TOPICS)[number]["id"];
export const ALL_TOPICS: string[] = [...CONTENT_TOPICS, ...MARKET_TOPICS].map((t) => t.id);
export const DEFAULT_TOPICS: TopicId[] = ["signals", "event_alert", "gold", "forex"];

export const cleanTopics = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && ALL_TOPICS.includes(x)))] : [];

/** هل يستحق العميل إشعار هذه التوصية؟ (موضوع التوصيات + سوق الأصل، وإن لم يختر أسواقاً فكل الأسواق) */
export function wantsSignal(topics: string[], assetClass: string | null | undefined): boolean {
  if (!topics.includes("signals")) return false;
  const markets = topics.filter((t) => MARKET_TOPICS.some((m) => m.id === t));
  return !markets.length || !assetClass || markets.includes(assetClass);
}

/** موضوع منشور تيليجرام حسب نوعه (null = لا يُرسل للعملاء) */
export function topicOfPostKind(kind: string): string | null {
  if (["news", "outlook", "weekly", "manual"].includes(kind)) return "news";
  if (["agenda", "event_alert", "event_result"].includes(kind)) return "event_alert";
  return null;
}

/** هل الخطة المدفوعة فعّالة الآن؟ */
export const isPaidActive = (plan: string | null | undefined, paidUntil: string | null | undefined, now = Date.now()) =>
  plan === "paid" && (!paidUntil || new Date(paidUntil).getTime() > now);
