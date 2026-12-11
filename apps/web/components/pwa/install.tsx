"use client";

import { Download, Plus, Share, SquarePlus, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { installMode, promptInstall, store, subscribeInstall, type InstallMode } from "@/lib/pwa-install";
import { cn } from "@/lib/utils";

export function useInstallMode(): InstallMode {
  return useSyncExternalStore(subscribeInstall, installMode, () => "unsupported");
}

const OPEN_IOS = "qfx:ios-install";
export const openIosInstall = () => window.dispatchEvent(new Event(OPEN_IOS));

/** شرح التثبيت على آيفون خطوة بخطوة (Safari لا يدعم زر تثبيت تلقائي) */
export function IosInstallSheet() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = () => setOpen(true);
    window.addEventListener(OPEN_IOS, h);
    return () => window.removeEventListener(OPEN_IOS, h);
  }, []);
  if (!open) return null;
  const steps = [
    { icon: Share, text: "اضغط زر المشاركة أسفل الشاشة في Safari (مربع بسهم للأعلى)." },
    { icon: SquarePlus, text: "مرّر للأسفل واختر «إضافة إلى الشاشة الرئيسية»." },
    { icon: Plus, text: "اضغط «إضافة» أعلى الشاشة — تظهر أيقونة QFX مع تطبيقاتك." },
  ];
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal aria-label="تثبيت التطبيق على آيفون">
      <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
      <div className="pb-safe absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-2xl bg-background p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-lg font-bold">ثبّت QFX على آيفون</p>
          <button onClick={() => setOpen(false)} aria-label="إغلاق" className="grid h-11 w-11 place-items-center rounded-full hover:bg-secondary">
            <X className="h-5 w-5" />
          </button>
        </div>
        <ol className="space-y-3">
          {steps.map(({ icon: Icon, text }, i) => (
            <li key={i} className="flex items-start gap-3 text-[15px] leading-7">
              <span className="num grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
              <span className="flex-1">{text}</span>
              <Icon className="mt-1 h-5 w-5 shrink-0 text-primary" />
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-lg bg-secondary p-3 text-sm leading-6 text-muted-foreground">
          مهم: افتح الموقع من <b>Safari</b> (لا يعمل التثبيت من متصفح آخر على آيفون). بعد التثبيت افتح QFX من الأيقونة لتفعيل الإشعارات.
        </p>
      </div>
    </div>
  );
}

/** زر «ثبّت التطبيق» للقوائم الجانبية — يختفي إذا كان مثبتاً أو المتصفح لا يدعم التثبيت */
export function InstallMenuButton({ className, onDone }: { className?: string; onDone?: () => void }) {
  const mode = useInstallMode();
  if (mode === "installed" || mode === "unsupported") return null;
  return (
    <button
      type="button"
      onClick={async () => {
        if (mode === "ios") openIosInstall();
        else await promptInstall();
        onDone?.();
      }}
      className={cn("flex min-h-11 w-full items-center gap-3 rounded-xl border border-border px-4 py-3 text-[15px] font-bold hover:bg-secondary", className)}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <Download className="h-[18px] w-[18px]" />
      </span>
      <span className="flex-1 text-start">
        ثبّت تطبيق QFX
        <span className="block text-xs font-normal text-muted-foreground">{mode === "ios" ? "طريقة التثبيت على آيفون" : "يفتح من الشاشة الرئيسية مثل أي تطبيق"}</span>
      </span>
    </button>
  );
}

const VISITS = "qfx.visits";
const DISMISSED = "qfx.install.dismissed";

/** رسالة «ثبّت التطبيق» من الزيارة الثانية فقط، وتختفي 30 يوماً إذا أُغلقت */
export function InstallNudge() {
  const mode = useInstallMode();
  const [show, setShow] = useState(false);
  useEffect(() => {
    // زيارة جديدة = جلسة جديدة للمتصفح
    let visits = Number(store(VISITS) ?? 0);
    try {
      if (!sessionStorage.getItem(VISITS)) {
        sessionStorage.setItem(VISITS, "1");
        visits += 1;
        store(VISITS, String(visits));
      }
    } catch {
      /* التخزين غير متاح */
    }
    const dismissed = Number(store(DISMISSED) ?? 0);
    const t = setTimeout(() => setShow(visits >= 2 && Date.now() - dismissed > 30 * 86_400_000), 4000);
    return () => clearTimeout(t);
  }, []);
  if (!show || (mode !== "prompt" && mode !== "ios")) return null;
  const close = () => {
    store(DISMISSED, String(Date.now()));
    setShow(false);
  };
  return (
    <div className="fixed inset-x-3 bottom-[calc(64px+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-border bg-background p-3 shadow-xl md:bottom-4" role="region" aria-label="تثبيت التطبيق">
      <img src="/icon-192.png" alt="" width={44} height={44} className="rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">ثبّت تطبيق QFX</p>
        <p className="text-xs text-muted-foreground">التوصيات والأسعار بضغطة من الشاشة الرئيسية</p>
      </div>
      <button
        onClick={async () => {
          if (mode === "ios") openIosInstall();
          else await promptInstall();
          close();
        }}
        className="min-h-11 rounded-pill bg-primary px-4 text-sm font-bold text-primary-foreground"
      >
        ثبّت
      </button>
      <button onClick={close} aria-label="لاحقاً" className="grid h-11 w-9 place-items-center text-muted-foreground">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
