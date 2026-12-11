"use client";

import { useEffect, useRef } from "react";

/** بعد هذه المدة بلا لمس/كتابة/تمرير نعتبر الزائر غائباً ونوقف التحديث حتى يعود */
const IDLE_MS = 5 * 60_000;

/**
 * تحديث دوري موفّر للاستهلاك:
 *  - فقط والتبويب ظاهر، ويتوقف إذا ترك الزائر الصفحة مفتوحة دون تفاعل 5 دقائق
 *  - عند العودة (إظهار التبويب أو أول حركة بعد الغياب) يحدّث مرة فوراً ثم يكمل الدورة
 *  - الطلبات نفسها تُخزَّن في كاش المتصفح حسب رؤوس الخادم (max-age / ETag)
 */
export function usePoll(load: () => unknown, everyMs: number, opts: { enabled?: boolean; immediate?: boolean } = {}) {
  const { enabled = true, immediate = false } = opts;
  const fn = useRef(load);
  useEffect(() => {
    fn.current = load;
  });

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastActive = Date.now();
    let paused = false;
    const active = () => document.visibilityState === "visible" && Date.now() - lastActive < IDLE_MS;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(tick, everyMs);
    };
    const tick = () => {
      if (!active()) {
        paused = true; // ينتظر عودة الزائر
        return;
      }
      void fn.current();
      schedule();
    };
    const wake = () => {
      const wasIdle = paused || Date.now() - lastActive >= IDLE_MS;
      lastActive = Date.now();
      if (wasIdle && document.visibilityState === "visible") {
        paused = false;
        void fn.current();
        schedule();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") wake();
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart", "mousemove"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    if (immediate) void fn.current();
    schedule();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, everyMs, immediate]);
}
