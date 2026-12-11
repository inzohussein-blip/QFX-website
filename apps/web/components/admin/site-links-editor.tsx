"use client";

import { ExternalLink, Save } from "lucide-react";
import { useState } from "react";
import { saveSiteLinksAction } from "@/app/admin/_actions/site-links";
import {
  normalizeEmail,
  normalizeLinks,
  normalizeTelegram,
  normalizeWhatsapp,
  whatsappHref,
  type SiteLinks,
} from "@/config/site-links";
import { Button } from "@/components/ui/button";
import { Field, inputCls } from "./settings/common";
import { ActionMessage, Section, useAction } from "./ui";

type Key = keyof SiteLinks;

/** يعرض النتيجة بعد التنظيف حتى يرى المدير ما سيُحفظ فعلاً */
function Preview({ raw, clean, href }: { raw: string; clean: string; href?: string }) {
  if (!raw.trim()) return null;
  if (!clean) return <p className="mt-1 text-[11px] text-destructive">⚠️ صيغة غير صحيحة — لن تُحفظ</p>;
  return (
    <a href={href ?? clean} target="_blank" rel="noopener" className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary" dir="ltr">
      {href ?? clean} <ExternalLink className="h-3 w-3" />
    </a>
  );
}

export function SiteLinksEditor({ initial, env, canEdit }: { initial: SiteLinks; env: Partial<Record<Key, string>>; canEdit: boolean }) {
  const [v, setV] = useState<SiteLinks>(initial);
  const [saved, setSaved] = useState<SiteLinks>(initial);
  const save = useAction(saveSiteLinksAction);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const set = (k: Key) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  const envHint = (k: Key) => (env[k] && !v[k].trim() ? `فارغ = يُستخدم الحالي من متغيرات البيئة: ${env[k]}` : undefined);

  const tg = normalizeTelegram(v.telegramUrl);
  const tgc = normalizeTelegram(v.telegramContact);
  const wa = normalizeWhatsapp(v.whatsapp);
  const em = normalizeEmail(v.email);
  const ref = normalizeLinks({ referralUrl: v.referralUrl }).referralUrl;

  return (
    <div className="space-y-6">
      <Section
        id="agency"
        title="🤝 الوسيط ورابط الإحالة"
        description="تظهر في أزرار «افتح حسابك» وقسم الوسيط الشريك في كل صفحات الموقع."
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="اسم شركة الوساطة" hint={envHint("brokerName") ?? "فارغ = «شركة الوساطة الشريكة»"}>
            <input className={inputCls} value={v.brokerName} disabled={!canEdit} onChange={set("brokerName")} placeholder="مثال: Exness" maxLength={80} />
          </Field>
          <div>
            <Field label="رابط الإحالة (IB)" hint={envHint("referralUrl") ?? "فارغ = الأزرار تنزل لنموذج الانضمام في الرئيسية"}>
              <input className={inputCls} value={v.referralUrl} disabled={!canEdit} onChange={set("referralUrl")} placeholder="https://…" dir="ltr" />
            </Field>
            <Preview raw={v.referralUrl} clean={ref} />
          </div>
        </div>
      </Section>

      <Section
        id="telegram"
        title="📣 قناة تيليجرام العامة"
        description="رابط الانضمام للقناة في الموقع (الرأس، الشريط السفلي، صفحة الأخبار، التذييل). القنوات التي ينشر فيها البوت تُدار من الإعدادات ← قنوات النشر."
      >
        <div className="max-w-xl">
          <Field label="رابط القناة" hint={envHint("telegramUrl") ?? "يقبل https://t.me/name أو @name أو رابط دعوة t.me/+…"}>
            <input className={inputCls} value={v.telegramUrl} disabled={!canEdit} onChange={set("telegramUrl")} placeholder="@qfx_channel" dir="ltr" />
          </Field>
          <Preview raw={v.telegramUrl} clean={tg} />
        </div>
      </Section>

      <Section id="contact" title="💬 تواصل معنا" description="تظهر أسفل الموقع في التذييل كأزرار تواصل. اترك الحقل فارغاً لإخفائه.">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <Field label="واتساب" hint="الرقم بالصيغة الدولية مع رمز الدولة">
              <input className={inputCls} value={v.whatsapp} disabled={!canEdit} onChange={set("whatsapp")} placeholder="+964 7xx xxx xxxx" dir="ltr" inputMode="tel" />
            </Field>
            <Preview raw={v.whatsapp} clean={wa} href={wa ? whatsappHref(wa) : undefined} />
          </div>
          <div>
            <Field label="تيليجرام (حساب الدعم)" hint="@username لحساب الدعم">
              <input className={inputCls} value={v.telegramContact} disabled={!canEdit} onChange={set("telegramContact")} placeholder="@qfx_support" dir="ltr" />
            </Field>
            <Preview raw={v.telegramContact} clean={tgc} />
          </div>
          <div>
            <Field label="البريد الإلكتروني" hint="اختياري">
              <input className={inputCls} value={v.email} disabled={!canEdit} onChange={set("email")} placeholder="support@qfx-group.com" dir="ltr" type="email" />
            </Field>
            {v.email.trim() && !em && <p className="mt-1 text-[11px] text-destructive">⚠️ بريد غير صحيح — لن يُحفظ</p>}
          </div>
        </div>
      </Section>

      {canEdit && (
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card/95 p-3 shadow-sm backdrop-blur">
          <Button
            disabled={save.pending || !dirty}
            onClick={async () => {
              const r = await save.run(v);
              if (r.ok) {
                // نعرض القيم بعد التنظيف كما حُفظت
                const n = normalizeLinks(v);
                setV(n);
                setSaved(n);
              }
            }}
          >
            <Save className="h-4 w-4" /> {save.pending ? "جارٍ الحفظ..." : "حفظ ونشر على الموقع"}
          </Button>
          {dirty && <span className="text-xs text-gold">تغييرات غير محفوظة</span>}
          <ActionMessage result={save.result} />
        </div>
      )}
    </div>
  );
}
