"use client";

import { saveMemberPushAction } from "@/app/(site)/account/actions";

export const b64ToBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);

/** يطلب إذن الإشعارات ثم يشترك هذا الجهاز لعميل QFX الحالي */
export async function enableMemberPush(): Promise<{ ok: boolean; message: string; denied?: boolean }> {
  if (!pushSupported()) return { ok: false, message: "الإشعارات غير متاحة في هذا المتصفح" };
  if ((await Notification.requestPermission()) !== "granted") return { ok: false, denied: true, message: "رفضت الإشعارات — فعّلها من إعدادات المتصفح" };
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!) });
  return saveMemberPushAction(sub.toJSON() as never, navigator.userAgent);
}

/** «لحظة قيمة» (ضغطة على توصية، إضافة رمز للمراقبة...) — بعدها فقط نقترح الإشعارات */
export const VALUE_EVENT = "qfx:value";
export const markValueMoment = (reason: "signal" | "watchlist" | "alert") => window.dispatchEvent(new CustomEvent(VALUE_EVENT, { detail: reason }));
