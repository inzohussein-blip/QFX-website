"use client";

import { useEffect } from "react";

/** يسجّل عامل الخدمة حتى يمكن تثبيت الموقع كتطبيق وتظهر صفحة «لا يوجد اتصال» عند الانقطاع */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const register = () =>
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => {
          // في التطبيق المثبّت: نحفظ آخر التوصيات مرة بكل جلسة لتظهر في صفحة «لا يوجد اتصال»
          const standalone = window.matchMedia("(display-mode: standalone)").matches;
          if (!standalone || sessionStorage.getItem("qfx.sigcache")) return;
          sessionStorage.setItem("qfx.sigcache", "1");
          return navigator.serviceWorker.ready.then(() => fetch("/api/live/signals"));
        })
        .catch(() => undefined);
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);
  return null;
}
