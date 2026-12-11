/**
 * روابط الوكالة وقنوات التواصل — تُدار من لوحة التحكم («الروابط والتواصل»)
 * وتظهر في أزرار الموقع والتذييل. القيم الفارغة تأخذ متغيرات البيئة القديمة إن وُجدت.
 * (ملف مشترك بين الخادم والمتصفح — بدون أسرار)
 */

export interface SiteLinks {
  /** رابط الإحالة (IB) لدى الوسيط — فارغ = الأزرار تنزل لنموذج الانضمام */
  referralUrl: string;
  /** اسم شركة الوساطة الشريكة */
  brokerName: string;
  /** رابط قناة تيليجرام العامة (t.me/…) — فارغ = تُخفى روابط القناة */
  telegramUrl: string;
  /** تواصل مباشر: حساب تيليجرام للدعم (@username أو رابط t.me) */
  telegramContact: string;
  /** رقم واتساب بالصيغة الدولية */
  whatsapp: string;
  /** بريد التواصل */
  email: string;
}

export const EMPTY_LINKS: SiteLinks = { referralUrl: "", brokerName: "", telegramUrl: "", telegramContact: "", whatsapp: "", email: "" };

export const DEFAULT_BROKER_NAME = "شركة الوساطة الشريكة";

const clean = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max) : "";

const httpUrl = (v: unknown) => {
  const s = clean(v, 300);
  if (!s) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
};

/** t.me/name أو @name أو name ← https://t.me/name (يقبل روابط الدعوة الخاصة t.me/+…) */
export function normalizeTelegram(v: unknown): string {
  const s = clean(v, 200);
  if (!s) return "";
  const m = s.match(/^(?:https?:\/\/)?(?:t(?:elegram)?\.me\/)?@?([+A-Za-z0-9_][A-Za-z0-9_-]{2,64})\/?$/);
  return m ? `https://t.me/${m[1]}` : "";
}

/** يُبقي الأرقام فقط ويحوّل 00 الدولية إلى صيغة wa.me */
export function normalizeWhatsapp(v: unknown): string {
  let d = clean(v, 40).replace(/[^\d]/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  return d.length >= 8 && d.length <= 15 ? d : "";
}

export function normalizeEmail(v: unknown): string {
  const s = clean(v, 120).toLowerCase();
  return /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(s) ? s : "";
}

/** ينظّف القيم المحفوظة (عند القراءة والحفظ) — القيمة غير الصالحة تُفرَّغ */
export function normalizeLinks(raw: unknown): SiteLinks {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    referralUrl: httpUrl(r.referralUrl),
    brokerName: clean(r.brokerName, 80),
    telegramUrl: normalizeTelegram(r.telegramUrl),
    telegramContact: normalizeTelegram(r.telegramContact),
    whatsapp: normalizeWhatsapp(r.whatsapp),
    email: normalizeEmail(r.email),
  };
}

export const whatsappHref = (n: string) => `https://wa.me/${n}`;
export const mailtoHref = (e: string) => `mailto:${e}`;

/** القيم التي يستخدمها الموقع فعلاً: المحفوظ، ثم متغيرات البيئة، ثم الافتراضي */
export interface ResolvedLinks extends SiteLinks {
  /** رابط زر «افتح حسابك» (رابط الإحالة أو نموذج الانضمام) */
  joinHref: string;
  /** أقرب وسيلة للتواصل مع الفريق: تيليجرام الدعم ← واتساب ← البريد ← القناة ("" = لا شيء) */
  supportHref: string;
}

export function resolveLinks(saved: SiteLinks, env: Partial<SiteLinks> = {}): ResolvedLinks {
  const referralUrl = saved.referralUrl || httpUrl(env.referralUrl);
  const r: ResolvedLinks = {
    referralUrl,
    brokerName: saved.brokerName || clean(env.brokerName, 80) || DEFAULT_BROKER_NAME,
    telegramUrl: saved.telegramUrl || normalizeTelegram(env.telegramUrl),
    telegramContact: saved.telegramContact,
    whatsapp: saved.whatsapp,
    email: saved.email,
    joinHref: referralUrl || "/#join",
    supportHref: "",
  };
  r.supportHref = r.telegramContact || (r.whatsapp ? whatsappHref(r.whatsapp) : "") || (r.email ? mailtoHref(r.email) : "") || r.telegramUrl;
  return r;
}

