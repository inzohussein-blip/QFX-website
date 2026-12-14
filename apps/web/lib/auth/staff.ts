import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { getDb } from "@/lib/db";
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
});

async function setSession(p: Omit<SessionPayload, "exp">, days = SESSION_DAYS) {
  const exp = Math.floor(Date.now() / 1000) + days * DAY;
  (await cookies()).set(STAFF_COOKIE, sign({ ...p, exp }), cookieOpts(days * DAY));
}

export async function clearStaffSession() {
  (await cookies()).delete(STAFF_COOKIE);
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
/**
 * دخول المدير من متغيرات Railway (ADMIN_EMAIL و ADMIN_PASSWORD، كلمة مرور 10 أحرف أو أكثر):
 * ينشئ حساب المدير إن لم يوجد، أو يعيد ضبط كلمة مروره ويفعّله إن وُجد — فتغيير المتغيرين
 * في Railway يكفي دائماً لاستعادة الدخول. من يملك متغيرات الخادم يملك اللوحة أصلاً.
 */
/** قيم المتغيرات بعد إزالة المسافات وعلامات الاقتباس المحيطة (تُلصق أحياناً مع القيمة في Railway) */
const unquote = (v: string | undefined) => (v ?? "").trim().replace(/^(["'])(.*)\1$/s, "$2").trim();
const envAdminEmail = () => unquote(process.env.ADMIN_EMAIL).toLowerCase();
const envAdminPassword = () => unquote(process.env.ADMIN_PASSWORD);

/** مقارنة بزمن ثابت (لا تكشف طول التطابق) */
function sameSecret(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

async function bootstrapAdmin(email: string, password: string): Promise<boolean> {
  const db = getDb();
  const envEmail = envAdminEmail();
  const envPass = envAdminPassword();
  if (!db || !envEmail) return false;
  if (email !== envEmail) return false;
  if (envPass.length < 10) {
    console.warn(`[auth] env admin: ADMIN_PASSWORD must be at least 10 characters (it has ${envPass.length})`);
    return false;
  }
  if (!sameSecret(password.trim(), envPass)) {
    console.warn("[auth] env admin: password differs from ADMIN_PASSWORD");
    return false;
  }
  const { data: existing } = await db.from("profiles").select("id, password_hash, role, disabled").eq("email", envEmail).maybeSingle();
  if (existing) {
    if (!existing.disabled && existing.role === "admin" && (await verifyPassword(envPass, existing.password_hash))) return true;
    const { error } = await db
      .from("profiles")
      .update({ password_hash: await hashPassword(envPass), role: "admin", disabled: false })
      .eq("id", existing.id);
    if (error) console.error("[auth] admin reset", error.message);
    return !error;
  }
  const { error } = await db.from("profiles").insert({ email: envEmail, full_name: "المدير", role: "admin", password_hash: await hashPassword(envPass) });
  if (error) console.error("[auth] bootstrap", error.message);
  return !error;
}

export type LoginResult = { ok: true; mfa: boolean } | { ok: false; message: string };

export async function loginStaff(emailRaw: string, password: string): Promise<LoginResult> {
  const db = getDb();
  if (!db) return { ok: false, message: "قاعدة البيانات غير مهيأة" };
  const email = emailRaw.trim().toLowerCase();
  const envAdmin = await bootstrapAdmin(email, password);
  if (envAdmin) password = envAdminPassword();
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
