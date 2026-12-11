"use client";

import { BellRing, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { store } from "@/lib/pwa-install";
import { enableMemberPush, pushSupported, VALUE_EVENT } from "@/lib/push-client";
import { readMe } from "@/lib/use-user";

const SNOOZE = "qfx.push.snooze";

/**
 * اقتراح الإشعارات بعد «لحظة قيمة» فقط (لا عند فتح الموقع): نافذة المتصفح الرسمية لا تظهر
 * إلا إذا ضغط الزائر «فعّل». «لاحقاً» يؤجل 14 يوماً.
 */
export function PushNudge() {
  const [state, setState] = useState<null | "member" | "guest">(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const h = () => {
      if (!pushSupported() || Notification.permission !== "default") return;
      if (Date.now() - Number(store(SNOOZE) ?? 0) < 14 * 86_400_000) return;
      setState(readMe() ? "member" : "guest");
    };
    window.addEventListener(VALUE_EVENT, h);
    return () => window.removeEventListener(VALUE_EVENT, h);
  }, []);
  if (!state) return null;
  const later = () => {
    store(SNOOZE, String(Date.now()));
    setState(null);
  };
  return (
    <div className="fixed inset-x-3 bottom-[calc(64px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md rounded-2xl border border-border bg-background p-4 shadow-xl md:bottom-4" role="region" aria-label="تفعيل الإشعارات">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <BellRing className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold">تصلك التوصية لحظة صدورها؟</p>
          <p className="mt-0.5 text-sm leading-6 text-muted-foreground">
            {state === "member" ? "فعّل الإشعارات على هذا الجهاز — توصيات وتنبيهات أسعارك فقط، بلا إزعاج." : "احصل على رقم QFX مجاناً ثم فعّل الإشعارات — توصيات وتنبيهات أسعارك فقط."}
          </p>
          {msg && <p className="mt-1 text-xs text-muted-foreground">{msg}</p>}
        </div>
        <button onClick={later} aria-label="إغلاق" className="grid h-11 w-9 shrink-0 place-items-center text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        {state === "member" ? (
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await enableMemberPush();
                if (r.ok) setState(null);
                else setMsg(r.message);
              } catch {
                setMsg("تعذّر التفعيل");
              } finally {
                setBusy(false);
              }
            }}
            className="min-h-11 flex-1 rounded-pill bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-60"
          >
            فعّل الإشعارات
          </button>
        ) : (
          <Link href="/account" onClick={() => setState(null)} className="grid min-h-11 flex-1 place-items-center rounded-pill bg-primary px-4 text-sm font-bold text-primary-foreground">
            احصل على رقمك
          </Link>
        )}
        <button onClick={later} className="min-h-11 rounded-pill px-4 text-sm font-semibold text-muted-foreground hover:bg-secondary">
          لاحقاً
        </button>
      </div>
    </div>
  );
}
