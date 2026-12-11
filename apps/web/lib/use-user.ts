"use client";

import { useEffect, useState } from "react";

export interface Me {
  /** رقم العميل الثابت QFX-xxxxx */
  id: string;
  /** الاسم الأول */
  n: string;
}

/** يقرأ كوكي qfx_me (غير سري: الرقم والاسم فقط) — بدون أي طلب للخادم */
export function readMe(): Me | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(/(?:^|;\s*)qfx_me=([^;]+)/);
  if (!m) return null;
  try {
    const v = JSON.parse(decodeURIComponent(m[1]!)) as Me;
    return v && typeof v.id === "string" ? v : null;
  } catch {
    return null;
  }
}

/** العميل الحالي في المتصفح (null = زائر، undefined = قبل القراءة) */
export function useUser(): Me | null | undefined {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- الكوكي يُقرأ بعد التحميل حتى يطابق الرسم الأول رسم الخادم
  useEffect(() => setMe(readMe()), []);
  return me;
}
