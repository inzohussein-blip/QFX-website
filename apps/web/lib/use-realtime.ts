"use client";

import { useState } from "react";
import { usePoll } from "./use-poll";

type Row = { id: string; created_at: string };

const POLL_MS = 60_000;

/**
 * يحتفظ بقائمة صفوف ويحدّثها دورياً من /api/live/<table> — فقط والتبويب ظاهر والزائر حاضر
 * (لا اتصالات دائمة؛ طلب صغير كل دقيقة من كاش المتصفح/الخادم، ويتوقف في الخلفية وعند الغياب).
 */
export function useRealtimeTable<T extends Row>(table: "signals" | "news", initial: T[], limit = 100) {
  const [rows, setRows] = useState<T[]>(initial);
  const [live, setLive] = useState(true); // الصفحة تصل ببيانات حديثة من الخادم

  // بيانات جديدة من الخادم (بعد تحديث الصفحة) تستبدل الحالية — أثناء الرسم بدل effect
  const [prevInitial, setPrevInitial] = useState(initial);
  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setRows(initial);
  }

  usePoll(
    async () => {
      try {
        // الرد عام ومخزّن في المتصفح 30 ثانية، وبعدها ETag يعيد 304 إن لم يتغيّر شيء
        const r = await fetch(`/api/live/${table}`);
        if (!r.ok) throw new Error(String(r.status));
        const data = (await r.json()) as T[];
        setRows(data.slice(0, limit));
        setLive(true);
      } catch {
        setLive(false);
      }
    },
    POLL_MS,
  );

  return { rows, live };
}
