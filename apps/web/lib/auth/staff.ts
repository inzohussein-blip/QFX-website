import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { getDb } from "@/lib/db";
import { adminHost, staffCookieDomain } from "@/lib/admin-gate";
import { hashPassword, sign, unsign, verifyPassword, verifyTotp } from "./crypto";

/** جلسة فريق اللوحة: كوكي موقّع httpOnly — لا يحتاج جدول جلسات */
export const STAFF_COOKIE = "qfx_staff";
const DAY = 86_400;
const SESSION_DAYS = 14;

export type StaffRole = "admin" | "editor";
export interface StaffUser {
  id: string;
  email: string;
  full_name: string | null;
  role: StaffRole;
  totp_enabled: boolean;
}

interface SessionPayload {
  uid: string;
  v: number; // session_version
  mfa: boolean; // اجتاز رمز التحقق (أو لا يحتاجه)
  exp: number; // ثوانٍ
}

const cookieOpts = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge,
  // مع البوابة المستقلة: الكوكي على النطاق الأب ليعمل التعديل المباشر على الموقع العام
  ...(staffCookieDomain(adminHost()) && process.env.NODE_ENV === "production" ? { domain: staffCookieDomain(adminHost()) } : {}),
});

async function setSession(p: Omit<SessionPayload, "exp">, days = SESSION_DAYS) {
  const exp = Math.floor(Date.now() / 1000) + days * DAY;
  (await cookies()).set(STAFF_COOKIE, sign({ ...p, exp }), cookieOpts(days * DAY));
}

export async function clearStaffSession() {
  const jar = await cookies();
  jar.set(STAFF_COOKIE, "", cookieOpts(0));
  jar.delete(STAFF_COOKIE);
}

/** الجلسة الحالية: { user, pendingMfa } أو null */
export const getStaffSession = cache(async (): Promise<{ user: StaffUser; pendingMfa: boolean } | null> => {
  // قراءة الكوكي أولاً تجعل أي صفحة تستخدمها ديناميكية دائماً (حتى أثناء البناء بدون قاعدة)
  const raw = (await cookies()).get(STAFF_COOKIE)?.value;
  const db = getDb();
  if (!db) return null;
  const p = unsign<SessionPayload>(raw);
  if (!p || p.exp < Date.now() / 1000) return null;
  const { data } = await db
    .from("profiles")
    .select("id, email, full_name, role, totp_enabled, session_version, disabled")
    .eq("id", p.uid)
    .maybeSingle();
  // دوران فقط (مدير ومحرر): أي دور قديم آخر لا يدخل اللوحة
  if (!data || data.disabled || data.session_version !== p.v || (data.role !== "admin" && data.role !== "editor")) return null;
  const { session_version: _v, disabled: _d, ...user } = data;
  return { user: user as StaffUser, pendingMfa: Boolean(data.totp_enabled) && !p.mfa };
});

/**
 * أول تشغيل: إن لم يوجد أي عضو فريق، يُنشأ المدير من ADMIN_EMAIL/ADMIN_PASSWORD
 * (بعدها غيّر كلمة المرور من «حسابي» ويمكن حذف المتغير).
 */
async function bootstrapAdmin(email: string, password: string): Promise<boolean> {
  const db = getDb();
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSWORD ?? "";
  if (!db || !envEmail || envPass.length < 10 || email !== envEmail || password !== envPass) return false;
  const { count } = await db.from("profiles").select("id", { count: "exact", head: true });
  if (count) return false;
  const { error } = await db.from("profiles").insert({ email: envEmail, full_name: "المدير", role: "admin", password_hash: await hashPassword(envPass) });
  if (error) console.error("[auth] bootstrap", error.message);
  return !error;
}

export type LoginResult = { ok: true; mfa: boolean } | { ok: false; message: string };

export async function loginStaff(emailRaw: string, password: string): Promise<LoginResult> {
  const db = getDb();
  if (!db) return { ok: false, message: "قاعدة البيانات غير مهيأة" };
  const email = emailRaw.trim().toLowerCase();
  await bootstrapAdmin(email, password);
  const { data } = await db.from("profiles").select("id, password_hash, session_version, totp_enabled, disabled").eq("email", email).maybeSingle();
  // نفس الرسالة دائماً — لا نكشف هل البريد مسجّل
  const fail = { ok: false as const, message: "البريد أو كلمة المرور غير صحيحة" };
  if (!data) {
    await verifyPassword(password, "scrypt$16384$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"); // توقيت متقارب
    return fail;
  }
  if (data.disabled || !(await verifyPassword(password, data.password_hash))) return fail;
  await setSession({ uid: data.id, v: data.session_version, mfa: !data.totp_enabled }, data.totp_enabled ? 1 / 96 : SESSION_DAYS);
  await db.from("profiles").update({ last_login_at: new Date().toISOString() }).eq("id", data.id);
  return { ok: true, mfa: Boolean(data.totp_enabled) };
}

/** الخطوة الثانية: رمز تطبيق المصادقة */
export async function completeMfa(code: string): Promise<boolean> {
  const db = getDb();
  const s = await getStaffSession();
  if (!db || !s) return false;
  const { data } = await db.from("profiles").select("totp_secret, session_version").eq("id", s.user.id).single();
  if (!data?.totp_secret || !verifyTotp(data.totp_secret, code)) return false;
  await setSession({ uid: s.user.id, v: data.session_version, mfa: true });
  return true;
}

/** بعد تغيير كلمة المرور/الرمز: إصدار جلسة جديدة للجهاز الحالي (والقديمة تبطل) */
export async function refreshSessionAfterBump(uid: string) {
  const db = getDb();
  if (!db) return;
  const { data } = await db.from("profiles").select("session_version").eq("id", uid).single();
  if (data) await setSession({ uid, v: data.session_version, mfa: true });
}
