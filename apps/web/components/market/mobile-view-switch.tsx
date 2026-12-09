"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";

function Switch({ chart, page }: { chart: ReactNode; page: ReactNode }) {
  return useSearchParams().get("view") === "chart" ? chart : page;
}

/**
 * يختار عرض الجوال (صفحة الرمز أو الشارت بملء الشاشة) في المتصفح بدل الخادم،
 * فتبقى الصفحة ثابتة (ISR) ولا تُعاد على الخادم لكل زيارة بسبب ?view=.
 */
export function MobileViewSwitch({ chart, page }: { chart: ReactNode; page: ReactNode }) {
  return (
    <Suspense fallback={page}>
      <Switch chart={chart} page={page} />
    </Suspense>
  );
}
