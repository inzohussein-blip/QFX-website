import { localParts } from "@qfx/shared";

/**
 * منشور سريع من تيليجرام (فكرة من Spir): المدير يرسل للبوت نصاً أو صورة مع تعليق يبدأ بـ
 *   نشر                ← ينشر فوراً
 *   تحليل XAUUSD @18:30 ← تحليل (مع تحذير المخاطر) ومجدول لأقرب 18:30 بتوقيت البوت
 * السطر الأول بعد الكلمة يبقى جزءاً من المنشور (عنوان)، والأسطر التالية النص.
 */
export interface ManualPost {
  analysis: boolean;
  body: string;
  at: Date | null; // null = الآن
}

const KINDS: Record<string, boolean> = { "نشر": false, post: false, "تحليل": true, analysis: true };
const TIME_RE = /@\s*([\d٠-٩]{1,2})[:：.]([\d٠-٩]{2})/;
const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

/** أقرب لحظة قادمة تكون فيها الساعة h:m بتوقيت المنطقة (اليوم أو غداً) */
export function nextLocal(h: number, m: number, timeZone: string, now = new Date()): Date {
  const p = localParts(now, timeZone);
  const [y, mo, d] = p.date.split("-").map(Number);
  const offset = Date.UTC(y, mo - 1, d, Math.floor(p.minutes / 60), p.minutes % 60) - Math.floor(now.getTime() / 60000) * 60000;
  let t = Date.UTC(y, mo - 1, d, h, m) - offset;
  if (t <= now.getTime()) t += 24 * 3600_000;
  return new Date(t);
}

/** null = ليست رسالة نشر؛ { error } = صيغة خاطئة */
export function parseManual(raw: string, timeZone: string, now = new Date()): ManualPost | { error: string } | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const [first, ...rest] = text.split("\n");
  const word = first.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  if (!(word in KINDS)) return null;
  let at: Date | null = null;
  let head = first.trim().slice(word.length).trim();
  const tm = head.match(TIME_RE);
  if (tm) {
    const h = Number(latin(tm[1]));
    const m = Number(latin(tm[2]));
    if (h > 23 || m > 59) return { error: "الوقت غير صحيح. اكتبه هكذا: @18:30" };
    at = nextLocal(h, m, timeZone, now);
    head = head.replace(TIME_RE, "").trim();
  }
  const bodyLines = rest.join("\n").trim();
  const analysis = KINDS[word];
  const title = head ? (analysis ? `📊 تحليل ${head}` : `**${head}**`) : analysis ? "📊 تحليل" : "";
  const body = [title, bodyLines].filter(Boolean).join("\n\n");
  return { analysis, body, at };
}
