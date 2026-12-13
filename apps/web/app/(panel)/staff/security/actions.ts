"use server";

import QRCode from "qrcode";
import { revalidatePath } from "next/cache";
import { hashPassword, newTotpSecret, totpUri, verifyPassword, verifyTotp } from "@/lib/auth/crypto";
import { getStaffSession, refreshSessionAfterBump } from "@/lib/auth/staff";
import { getDb } from "@/lib/db";

export interface SecState {
  ok: boolean;
  message: string;
  qr?: string;
  secret?: string;
}

async function me() {
  const s = await getStaffSession();
  const db = getDb();
  if (!s || s.pendingMfa || !db) throw new Error("سجّل الدخول أولاً");
  return { s, db };
}

async function bump(db: NonNullable<ReturnType<typeof getDb>>, uid: string, patch: Record<string, unknown>) {
  const { data } = await db.from("profiles").select("session_version").eq("id", uid).single();
  await db.from("profiles").update({ ...patch, session_version: (data?.session_version ?? 1) + 1 }).eq("id", uid);
  await refreshSessionAfterBump(uid); // الأجهزة الأخرى تخرج، هذا الجهاز يبقى
}

export async function changePassword(_: SecState, f: FormData): Promise<SecState> {
  const { s, db } = await me();
  const cur = String(f.get("current") ?? "");
  const next = String(f.get("next") ?? "");
  if (next.length < 10) return { ok: false, message: "كلمة المرور الجديدة 10 أحرف على الأقل" };
  const { data } = await db.from("profiles").select("password_hash").eq("id", s.user.id).single();
  if (!(await verifyPassword(cur, data?.password_hash))) return { ok: false, message: "كلمة المرور الحالية غير صحيحة" };
  await bump(db, s.user.id, { password_hash: await hashPassword(next) });
  return { ok: true, message: "تم تغيير كلمة المرور — خرجت الأجهزة الأخرى" };
}

/** الخطوة 1: سر جديد (غير مفعّل حتى يُثبت بالرمز) */
export async function startTotp(): Promise<SecState> {
  const { s, db } = await me();
  const secret = newTotpSecret();
  await db.from("profiles").update({ totp_secret: secret, totp_enabled: false }).eq("id", s.user.id);
  const qr = await QRCode.toDataURL(totpUri(secret, s.user.email), { margin: 1, width: 220 });
  return { ok: true, message: "", qr, secret };
}

export async function confirmTotp(_: SecState, f: FormData): Promise<SecState> {
  const { s, db } = await me();
  const { data } = await db.from("profiles").select("totp_secret").eq("id", s.user.id).single();
  if (!data?.totp_secret || !verifyTotp(data.totp_secret, String(f.get("code") ?? ""))) return { ok: false, message: "الرمز غير صحيح" };
  await bump(db, s.user.id, { totp_enabled: true });
  revalidatePath("/staff/security");
  return { ok: true, message: "تم تفعيل التحقق بخطوتين ✅" };
}

export async function disableTotp(_: SecState, f: FormData): Promise<SecState> {
  const { s, db } = await me();
  const { data } = await db.from("profiles").select("totp_secret").eq("id", s.user.id).single();
  if (!data?.totp_secret || !verifyTotp(data.totp_secret, String(f.get("code") ?? ""))) return { ok: false, message: "اكتب الرمز الحالي من التطبيق للتأكيد" };
  await bump(db, s.user.id, { totp_enabled: false, totp_secret: null });
  revalidatePath("/staff/security");
  return { ok: true, message: "أُلغي التحقق بخطوتين" };
}
