"use client";

import type { Signal } from "@qfx/shared";
import { Crown, Lock } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { readMe } from "@/lib/use-user";
import { SignalCard } from "./signal-card";

type State = { status: "loading" | "guest" | "free" | "paid"; signals: Signal[] };

/** قسم التوصيات الخاصة: يظهر محتواه لعملاء الخطة المميزة فقط (التحقق على الخادم) */
export function PaidSignals() {
  const [s, setS] = useState<State>({ status: "loading", signals: [] });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- كوكي العميل يُقرأ في المتصفح فقط (الصفحة ثابتة ومخزّنة)
    if (!readMe()) return setS({ status: "guest", signals: [] });
    const load = () =>
      fetch("/api/signals/paid", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: State) => setS(d))
        .catch(() => setS({ status: "guest", signals: [] }));
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60_000);
    return () => clearInterval(t);
  }, []);

  if (s.status === "loading") return null;
  return (
    <section className="space-y-4 rounded-2xl border border-gold/30 bg-gold/5 p-5 md:p-6">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Crown className="h-5 w-5 text-gold" /> التوصيات الخاصة
      </h2>
      {s.status === "paid" ? (
        s.signals.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {s.signals.map((sig) => (
              <SignalCard key={sig.id} signal={sig} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">لا توجد توصيات خاصة حالياً — يصلك إشعار فور نشر أي توصية.</p>
        )
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <Lock className="h-8 w-8 text-gold" />
          <p className="min-w-0 flex-1 text-sm leading-7 text-muted-foreground">
            توصيات إضافية بإدارة صفقة كاملة لعملاء الخطة المميزة، تصلهم كإشعار على الجوال فوراً.
            {s.status === "free" ? " تواصل مع الفريق برقمك لتفعيلها." : " سجّل أولاً للحصول على رقمك المجاني."}
          </p>
          <Link href="/account" className={buttonVariants({ size: "sm" })}>
            {s.status === "free" ? "حسابي" : "احصل على رقمك"}
          </Link>
        </div>
      )}
    </section>
  );
}
