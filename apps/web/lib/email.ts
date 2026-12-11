import "server-only";
import { siteConfig } from "@/config/site";

/**
 * بريد عبر Resend (الخطة المجانية: 3,000 رسالة/شهر، 100/يوم) — عبر fetch مباشرة بلا مكتبات.
 * معطّل تلقائياً إن لم يُضبط RESEND_API_KEY و EMAIL_FROM.
 */
export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, paragraphs: string[], cta?: { label: string; url: string }) {
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#f4f6fa;font-family:Tahoma,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:12px;padding:28px;text-align:right">
<tr><td style="font-size:20px;font-weight:bold;color:#0A1F44;padding-bottom:12px">${esc(title)}</td></tr>
${paragraphs.map((p) => `<tr><td style="font-size:15px;line-height:1.9;color:#333;padding-bottom:10px">${esc(p)}</td></tr>`).join("")}
${cta ? `<tr><td style="padding:14px 0"><a href="${esc(cta.url)}" style="background:#2962FF;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">${esc(cta.label)}</a></td></tr>` : ""}
<tr><td style="font-size:12px;color:#888;border-top:1px solid #eee;padding-top:14px">${esc(siteConfig.name)} — التداول ينطوي على مخاطر عالية وقد تخسر رأس مالك.</td></tr>
</table></td></tr></table></body></html>`;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!emailEnabled()) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, html, reply_to: process.env.EMAIL_REPLY_TO || undefined }),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) console.warn("[email] resend", r.status);
    return r.ok;
  } catch (e) {
    console.warn("[email] failed", e instanceof Error ? e.message : e);
    return false;
  }
}

export function leadConfirmation(name: string, telegramUrl = "") {
  return layout(
    `أهلاً ${name}، استلمنا طلبك ✅`,
    [
      "شكراً لانضمامك إلى QFX. سيتواصل معك أحد أفراد الفريق قريباً لتأكيد ربط حسابك وإضافتك إلى قناة التوصيات.",
      "إلى ذلك الحين يمكنك متابعة التحليلات والأخبار على الموقع وقناة تيليجرام.",
    ],
    telegramUrl ? { label: "قناة تيليجرام", url: telegramUrl } : undefined,
  );
}

export function welcomeEmail(name: string, publicId: string) {
  return layout(
    `أهلاً ${name} — رقمك ${publicId}`,
    [
      `رقمك الثابت في QFX هو ${publicId} — احتفظ به، فهو هويتك عند التواصل مع الفريق.`,
      "من صفحة «حسابي» اختر الأخبار التي تريد إشعاراتها، وفعّل الإشعارات، وأضف التطبيق للشاشة الرئيسية.",
      "إذا غيّرت جوالك: افتح «حسابي» ← «استعادة رقمي» وسيصلك رمز على هذا البريد.",
    ],
    { label: "فتح حسابي", url: `${siteConfig.url}/account` },
  );
}

export function recoveryCodeEmail(name: string, code: string) {
  return layout(
    `رمز الاستعادة: ${code}`,
    [
      `أهلاً ${name}، استخدم هذا الرمز لربط جهازك الجديد برقمك في QFX:`,
      code.split("").join(" "),
      "الرمز صالح 15 دقيقة. إذا لم تطلبه فتجاهل هذه الرسالة.",
    ],
  );
}
