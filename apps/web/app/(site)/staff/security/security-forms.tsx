"use client";

import { ShieldCheck } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { changePassword, confirmTotp, disableTotp, startTotp, type SecState } from "./actions";

const init: SecState = { ok: false, message: "" };
const Msg = ({ s }: { s: SecState }) => (s.message ? <p className={`text-sm ${s.ok ? "text-success" : "text-destructive"}`}>{s.message}</p> : null);

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, init);
  return (
    <form action={action} className="space-y-3">
      <div>
        <Label htmlFor="current">كلمة المرور الحالية</Label>
        <Input id="current" name="current" type="password" required dir="ltr" autoComplete="current-password" />
      </div>
      <div>
        <Label htmlFor="next">كلمة المرور الجديدة (10 أحرف+)</Label>
        <Input id="next" name="next" type="password" required minLength={10} dir="ltr" autoComplete="new-password" />
      </div>
      <Msg s={state} />
      <Button type="submit" disabled={pending}>حفظ</Button>
    </form>
  );
}

export function TotpForm({ enabled }: { enabled: boolean }) {
  const [setup, setSetup] = useState<SecState | null>(null);
  const [busy, start] = useTransition();
  const [cState, confirm, cPending] = useActionState(confirmTotp, init);
  const [dState, disable, dPending] = useActionState(disableTotp, init);

  if (enabled && !cState.ok) {
    return (
      <form action={disable} className="space-y-3">
        <p className="flex items-center gap-2 text-sm text-success">
          <ShieldCheck className="h-5 w-5" /> التحقق بخطوتين مفعّل
        </p>
        <div className="flex gap-2">
          <Input name="code" inputMode="numeric" maxLength={6} placeholder="الرمز الحالي" dir="ltr" className="max-w-40" />
          <Button type="submit" variant="outline" disabled={dPending}>إلغاء التفعيل</Button>
        </div>
        <Msg s={dState} />
      </form>
    );
  }
  if (cState.ok) return <Msg s={cState} />;

  return (
    <div className="space-y-3">
      {!setup ? (
        <Button disabled={busy} onClick={() => start(async () => setSetup(await startTotp()))}>
          <ShieldCheck className="h-4 w-4" /> تفعيل التحقق بخطوتين
        </Button>
      ) : (
        <form action={confirm} className="space-y-3 rounded-lg border border-border p-4">
          <p className="text-sm">1. امسح الرمز بتطبيق المصادقة (Google Authenticator أو Authy):</p>
          <img src={setup.qr} alt="QR" className="h-44 w-44 rounded bg-white p-2" />
          <p className="text-xs text-muted-foreground">
            أو أدخل المفتاح يدوياً: <code dir="ltr" className="select-all break-all">{setup.secret}</code>
          </p>
          <p className="text-sm">2. اكتب الرمز الظاهر في التطبيق:</p>
          <div className="flex gap-2">
            <Input name="code" inputMode="numeric" maxLength={6} required dir="ltr" className="max-w-40" />
            <Button type="submit" disabled={cPending}>تأكيد</Button>
          </div>
          <Msg s={cState} />
        </form>
      )}
    </div>
  );
}
