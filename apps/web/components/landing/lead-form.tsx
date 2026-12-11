"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { registerClient, type ProfileState } from "@/app/(site)/account/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

/** نموذج الانضمام في الصفحة الرئيسية: يسجّل العميل ويعطيه رقمه الثابت فوراً (نفس تسجيل «حسابي») */
export function LeadForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<ProfileState, FormData>(registerClient, { ok: false, message: "" });
  const [t, setT] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- وقت فتح الصفحة لا يُعرف إلا بعد التحميل في المتصفح (فحص الإرسال الآلي)
  useEffect(() => setT(String(Date.now())), []);

  if (state.ok) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <CheckCircle2 className="h-12 w-12 text-success" />
        <p className="font-semibold">{state.message}</p>
        <p className="num text-3xl font-black" dir="ltr">{state.id}</p>
        <p className="text-sm text-muted-foreground">اختر الأخبار التي تريد إشعاراتها وفعّل التنبيهات من حسابك.</p>
        <Link href="/account" className={buttonVariants()}>إعداد الإشعارات</Link>
      </div>
    );
  }

  const v = state.values ?? {};
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" key={JSON.stringify(v)}>
      <input type="hidden" name="ref" value={params.get("ref") ?? ""} />
      <input type="hidden" name="t" value={t} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="sm:col-span-2">
        <Label htmlFor="full_name">الاسم الكامل *</Label>
        <Input id="full_name" name="full_name" required minLength={2} autoComplete="name" defaultValue={v.full_name} />
      </div>
      <div>
        <Label htmlFor="phone">رقم الهاتف / واتساب *</Label>
        <Input id="phone" name="phone" type="tel" required dir="ltr" placeholder="+964…" autoComplete="tel" defaultValue={v.phone} />
      </div>
      <div>
        <Label htmlFor="email">البريد الإلكتروني *</Label>
        <Input id="email" name="email" type="email" required dir="ltr" autoComplete="email" defaultValue={v.email} />
      </div>
      <div>
        <Label htmlFor="telegram">معرّف تيليجرام</Label>
        <Input id="telegram" name="telegram" placeholder="@username" dir="ltr" defaultValue={v.telegram} />
      </div>
      <div>
        <Label htmlFor="broker_account_id">رقم حساب التداول (إن وُجد)</Label>
        <Input id="broker_account_id" name="broker_account_id" dir="ltr" defaultValue={v.broker_account_id} />
      </div>
      <label className="flex items-start gap-2 text-xs leading-5 text-muted-foreground sm:col-span-2">
        <input type="checkbox" name="agree" required className="mt-1" />
        <span>
          أوافق على <a href="/terms" className="underline">الشروط</a> و<a href="/risk" className="underline">إفصاح المخاطر</a> و
          <a href="/privacy" className="underline">سياسة الخصوصية</a>.
        </span>
      </label>
      {state.message && <p className="text-sm text-destructive sm:col-span-2">{state.message}</p>}
      <Button type="submit" size="lg" disabled={pending} className="sm:col-span-2">
        {pending ? "جارٍ التسجيل..." : "احصل على رقمك المجاني"}
      </Button>
    </form>
  );
}
