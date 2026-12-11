"use client";

import { Check, Download, KeyRound, Share } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { CONTENT_TOPICS, MARKET_TOPICS } from "@qfx/shared";
import { registerClient, requestRecovery, saveTopicsAction, verifyRecovery, type ProfileState } from "@/app/(site)/account/actions";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const init: ProfileState = { ok: false, message: "" };

function Chip({ on, label, hint, onClick }: { on: boolean; label: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={cn(
        "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-start text-sm transition-colors",
        on ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-secondary",
      )}
    >
      <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-md border", on ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
        {on && <Check className="h-3.5 w-3.5" />}
      </span>
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
    </button>
  );
}

/** اختيار المواضيع — في نموذج التسجيل (حقول مخفية) أو في الحساب (حفظ فوري) */
export function TopicsPicker({ initial, name, autosave }: { initial: string[]; name?: string; autosave?: boolean }) {
  const [sel, setSel] = useState<string[]>(initial);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const toggle = (id: string) => {
    const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id];
    setSel(next);
    if (autosave)
      start(async () => {
        const r = await saveTopicsAction(next);
        setMsg(r.message);
      });
  };
  return (
    <div className="space-y-3">
      {name && sel.map((t) => <input key={t} type="hidden" name={name} value={t} />)}
      <div className="grid gap-2 sm:grid-cols-2">
        {CONTENT_TOPICS.map((t) => (
          <Chip key={t.id} on={sel.includes(t.id)} label={t.label} hint={t.hint} onClick={() => toggle(t.id)} />
        ))}
      </div>
      <p className="pt-1 text-xs font-semibold text-muted-foreground">الأسواق التي تهمّك (للتوصيات) — بدون اختيار = كل الأسواق</p>
      <div className="flex flex-wrap gap-2">
        {MARKET_TOPICS.map((t) => (
          <Chip key={t.id} on={sel.includes(t.id)} label={t.label} onClick={() => toggle(t.id)} />
        ))}
      </div>
      {autosave && <p className="h-4 text-xs text-muted-foreground">{pending ? "جارٍ الحفظ..." : msg}</p>}
    </div>
  );
}

export function RegisterForm({ defaultTopics }: { defaultTopics: string[] }) {
  const [state, action, pending] = useActionState(registerClient, init);
  const [t, setT] = useState(0);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- وقت فتح الصفحة لا يُعرف إلا بعد التحميل في المتصفح (فحص الإرسال الآلي)
  useEffect(() => setT(Date.now()), []);
  const v = state.values ?? {};
  return (
    <form action={action} className="space-y-4" key={JSON.stringify(v)}>
      <input type="hidden" name="t" value={t} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div>
        <Label htmlFor="full_name">الاسم</Label>
        <Input id="full_name" name="full_name" required minLength={2} maxLength={120} autoComplete="name" defaultValue={v.full_name} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="phone">رقم الهاتف (مع رمز الدولة)</Label>
          <Input id="phone" name="phone" type="tel" required dir="ltr" placeholder="+964 7xx xxx xxxx" autoComplete="tel" defaultValue={v.phone} />
        </div>
        <div>
          <Label htmlFor="email">البريد الإلكتروني</Label>
          <Input id="email" name="email" type="email" required dir="ltr" autoComplete="email" defaultValue={v.email} />
        </div>
      </div>
      <div>
        <Label>ماذا تريد أن يصلك؟</Label>
        <TopicsPicker initial={v.topics ? v.topics.split(",").filter(Boolean) : defaultTopics} name="topics" />
      </div>
      <label className="flex items-start gap-2 text-sm leading-6 text-muted-foreground">
        <input type="checkbox" name="agree" required className="mt-1.5" />
        <span>
          أوافق على{" "}
          <Link href="/terms" className="text-primary hover:underline">الشروط</Link> و
          <Link href="/risk" className="text-primary hover:underline">إفصاح المخاطر</Link> و
          <Link href="/privacy" className="text-primary hover:underline">سياسة الخصوصية</Link>.
        </span>
      </label>
      {state.message && !state.ok && <p className="text-sm text-destructive">{state.message}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "جارٍ التسجيل..." : "احصل على رقمي المجاني"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">بدون كلمة مرور — هذا الجهاز يتذكرك تلقائياً.</p>
    </form>
  );
}

export function RecoverForm() {
  const [reqState, request, reqPending] = useActionState(requestRecovery, init);
  const [verState, verify, verPending] = useActionState(verifyRecovery, init);
  const [email, setEmail] = useState("");
  const codeStep = reqState.step === "code" || verState.step === "code";
  return (
    <div className="space-y-3">
      <form action={request} className="flex flex-wrap gap-2">
        <Input name="email" type="email" required dir="ltr" placeholder="بريدك المسجّل" value={email} onChange={(e) => setEmail(e.target.value)} className="min-w-0 flex-1" />
        <Button type="submit" variant="outline" disabled={reqPending}>
          <KeyRound className="h-4 w-4" /> أرسل رمزاً
        </Button>
      </form>
      {reqState.message && <p className={cn("text-sm", reqState.ok ? "text-muted-foreground" : "text-destructive")}>{reqState.message}</p>}
      {codeStep && (
        <form action={verify} className="flex flex-wrap gap-2">
          <input type="hidden" name="email" value={email} />
          <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required dir="ltr" placeholder="الرمز" className="w-36 text-center tracking-[0.3em]" />
          <Button type="submit" disabled={verPending}>تأكيد</Button>
        </form>
      )}
      {verState.message && !verState.ok && <p className="text-sm text-destructive">{verState.message}</p>}
    </div>
  );
}

/** تلميح التثبيت كتطبيق (أندرويد: زر تثبيت، آيفون: شرح «إضافة للشاشة الرئيسية») */
export function InstallHint() {
  const [prompt, setPrompt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [mode, setMode] = useState<"installed" | "ios" | "other" | null>(null);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- بيئة المتصفح (مثبّت/آيفون) لا تُعرف أثناء رسم الخادم
    if (standalone) return setMode("installed");
    setMode(/iphone|ipad|ipod/i.test(navigator.userAgent) ? "ios" : "other");
    const h = (e: Event) => {
      e.preventDefault();
      setPrompt(e as Event & { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);
  if (mode === "installed" || mode === null) return null;
  if (mode === "ios")
    return (
      <p className="flex items-start gap-2 rounded-lg bg-secondary p-3 text-sm leading-6">
        <Share className="mt-0.5 h-4 w-4 shrink-0" />
        على آيفون: اضغط زر المشاركة في Safari ثم «إضافة إلى الشاشة الرئيسية» — بعدها افتح QFX من الأيقونة وفعّل الإشعارات.
      </p>
    );
  if (!prompt) return null;
  return (
    <Button variant="outline" onClick={() => prompt.prompt().then(() => setPrompt(null))}>
      <Download className="h-4 w-4" /> ثبّت التطبيق على جهازك
    </Button>
  );
}
