"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { hashPassword, randomToken } from "@/lib/auth/crypto";
import { audit, requireRole } from "@/lib/admin/session";

const ROLES = ["admin", "editor", "viewer"];
/** كلمة مرور مؤقتة سهلة النسخ (تُعرض مرة واحدة ويغيّرها العضو من «أمان الحساب») */
const tempPassword = () => randomToken(12).replace(/[-_]/g, "x");

async function bumpVersion(db: Awaited<ReturnType<typeof requireRole>>["db"], id: string, patch: Record<string, unknown>) {
  const { data } = await db.from("profiles").select("session_version, full_name, email").eq("id", id).maybeSingle();
  if (!data) return null;
  const { error } = await db.from("profiles").update({ ...patch, session_version: (data.session_version ?? 1) + 1 }).eq("id", id);
  return error ? null : data;
}

async function lastAdminGuard(db: Awaited<ReturnType<typeof requireRole>>["db"], id: string) {
  const { data } = await db.from("profiles").select("id").eq("role", "admin").eq("disabled", false);
  return (data ?? []).length <= 1 && data?.[0]?.id === id;
}

/** تغيير الدور، أو "disabled" لإيقاف الحساب (يخرج من كل الأجهزة فوراً) */
export async function setRoleAction(profileId: string, role: string): Promise<ActionResult> {
  const ctx = await requireRole("admin");
  if (role !== "disabled" && !ROLES.includes(role)) return { ok: false, message: "دور غير صالح" };
  if (role !== "admin" && (await lastAdminGuard(ctx.db, profileId))) return { ok: false, message: "لا يمكن إزالة آخر مدير" };
  const patch = role === "disabled" ? { disabled: true } : { role, disabled: false };
  const row = await bumpVersion(ctx.db, profileId, patch);
  if (!row) return { ok: false, message: "العضو غير موجود" };
  await audit(ctx, "team.role", `${row.full_name ?? row.email} → ${role}`);
  revalidatePath("/admin/team");
  return { ok: true, message: role === "disabled" ? "أُوقف الحساب" : "تم تغيير الدور" };
}

/** إضافة عضو: بريد + اسم + دور → كلمة مرور مؤقتة تُعرض مرة واحدة */
export async function addMemberAction(_: ActionResult, f: FormData): Promise<ActionResult> {
  const ctx = await requireRole("admin");
  if (ctx.demo) return { ok: false, message: "غير متاح في وضع المعاينة" };
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const full_name = String(f.get("full_name") ?? "").trim().slice(0, 120) || null;
  const role = String(f.get("role") ?? "editor");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "البريد غير صالح" };
  if (!ROLES.includes(role)) return { ok: false, message: "دور غير صالح" };
  const pw = tempPassword();
  const { error } = await ctx.db.from("profiles").insert({ email, full_name, role, password_hash: await hashPassword(pw) });
  if (error) return { ok: false, message: error.code === "23505" ? "البريد موجود في الفريق مسبقاً" : error.message };
  await audit(ctx, "team.add", `${email} (${role})`);
  revalidatePath("/admin/team");
  return { ok: true, message: `تمت الإضافة. كلمة المرور المؤقتة (تظهر مرة واحدة): ${pw} — الدخول من /login ثم تغييرها من «أمان الحساب».` };
}

/** إعادة تعيين كلمة المرور (وإلغاء التحقق بخطوتين إن فقد العضو جواله) */
export async function resetAccessAction(profileId: string, alsoMfa: boolean): Promise<ActionResult> {
  const ctx = await requireRole("admin");
  if (ctx.demo) return { ok: false, message: "غير متاح في وضع المعاينة" };
  const pw = tempPassword();
  const row = await bumpVersion(ctx.db, profileId, {
    password_hash: await hashPassword(pw),
    ...(alsoMfa ? { totp_enabled: false, totp_secret: null } : {}),
  });
  if (!row) return { ok: false, message: "العضو غير موجود" };
  await audit(ctx, "team.reset", `${row.email}${alsoMfa ? " +mfa" : ""}`);
  return { ok: true, message: `كلمة المرور المؤقتة الجديدة: ${pw}` };
}
