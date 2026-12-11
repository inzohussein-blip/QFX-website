"use client";

import { useEffect, useState } from "react";

type Row = { id: string; created_at: string };

const POLL_MS = 45_000;

/**
 * يحتفظ بقائمة صفوف ويحدّثها دورياً من /api/live/<table> — فقط والتبويب ظاهر
 * (لا اتصالات دائمة؛ طلب صغير من الكاش كل 45 ثانية، ويتوقف تماماً في الخلفية).
 */
export function useRealtimeTable<T extends Row>(table: "signals" | "news", initial: T[], limit = 100) {
  const [rows, setRows] = useState<T[]>(initial);
  const [live, setLive] = useState(false);

  // بيانات جديدة من الخادم (بعد تحديث الصفحة) تستبدل الحالية — أثناء الرسم بدل effect
  const [prevInitial, setPrevInitial] = useState(initial);
  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setRows(initial);
  }

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let stopped = false;
    const load = async () => {
      try {
        const r = await fetch(`/api/live/${table}`, { cache: "no-store" });
        if (!r.ok) throw new Error(String(r.status));
        const data = (await r.json()) as T[];
        if (!stopped) {
          setRows(data.slice(0, limit));
          setLive(true);
        }
      } catch {
        if (!stopped) setLive(false);
      }
    };
    const start = () => {
      if (timer) return;
      timer = setInterval(load, POLL_MS);
      setLive(true);
    };
    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void load();
        start();
      } else stop();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stopped = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [table, limit]);

  return { rows, live };
}
