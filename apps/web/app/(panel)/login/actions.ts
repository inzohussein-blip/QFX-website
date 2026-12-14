"use server";

import { redirect } from "next/navigation";
import { clearStaffSession, completeMfa, loginStaff } from "@/lib/auth/staff";
import { allowShared, hitShared } from "@/lib/rate-limit";

export interface LoginState {
  ok: boolean;
  message: string;
  /** يُعاد للنموذج حتى لا يُمسح البريد بعد محاولة فاشلة */
  email?: string;
}

const safeNext = (raw: unknown, fallback = "/admin") => {
  const s = String(raw ?? "");
  return s.startsWith("/") && !s.startsWith("//") ? s : fallback;
};

/** دخول فريق اللوحة: البريد + كلمة المرور (ثم رمز التحقق إن كان مفعّلاً) */
export async function staffLogin(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const next = safeNext(form.get("next"));
  if (!email || !password) return { ok: false, message: "اكتب البريد وكلمة المرور", email };
  // حماية من التخمين: 8 محاولات لكل جهاز و10 لكل بريد كل 15 دقيقة
  if (!(await allowShared("staff-login", 8, 15 * 60_000)) || !(await hitShared(`staff-login:${email}`, 10, 15 * 60_000))) {
    return { ok: false, message: "محاولات كثيرة — انتظر 15 دقيقة", email };
  }
  const r = await loginStaff(email, password);
  if (!r.ok) return { ...r, email };
  redirect(r.mfa ? `/mfa?next=${encodeURIComponent(next)}` : next);
}

export async function mfaVerify(_: LoginState, form: FormData): Promise<LoginState> {
  if (!(await allowShared("staff-mfa", 6, 10 * 60_000))) return { ok: false, message: "محاولات كثيرة — انتظر قليلاً" };
  const ok = await completeMfa(String(form.get("code") ?? ""));
  if (!ok) return { ok: false, message: "الرمز غير صحيح أو انتهت الجلسة — أعد الدخول إن تكرر" };
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  await clearStaffSession();
  redirect("/login");
}
