"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * قائمة المتابعة الشخصية: تُحفظ في المتصفح (بلا خادم ولا حساب)، وتُزامن مع الحساب
 * فقط إذا كان الزائر مسجّلاً — فلا استدعاءات للخادم لزوار الموقع العاديين.
 */
const KEY = "qfx-watchlist";
const EVT = "qfx-watchlist";

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

let snapshot: string[] | null = null;
const getSnapshot = () => (snapshot ??= read());
const EMPTY: string[] = [];

function subscribe(cb: () => void) {
  const on = () => {
    snapshot = read();
    cb();
  };
  window.addEventListener(EVT, on);
  window.addEventListener("storage", on);
  return () => {
    window.removeEventListener(EVT, on);
    window.removeEventListener("storage", on);
  };
}

export function writeWatchlist(list: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)));
  } catch {}
  window.dispatchEvent(new Event(EVT));
}

/** هل هذا الجهاز مرتبط برقم عميل؟ (كوكي qfx_me يُقرأ دون طلب) */
export const hasSession = () => typeof document !== "undefined" && /(?:^|;\s*)qfx_me=/.test(document.cookie);

export function useWatchlist(onChange?: (list: string[]) => void) {
  const list = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  const toggle = useCallback(
    (symbol: string) => {
      const cur = read();
      const adding = !cur.includes(symbol);
      const next = adding ? [symbol, ...cur] : cur.filter((s) => s !== symbol);
      writeWatchlist(next);
      if (adding) window.dispatchEvent(new CustomEvent("qfx:value", { detail: "watchlist" }));
      onChange?.(next);
    },
    [onChange],
  );
  return { list, toggle, has: (s: string) => list.includes(s) };
}
