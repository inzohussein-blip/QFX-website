import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getStaffSession, type StaffRole } from "@/lib/auth/staff";
import { getDb, isDbConfigured, type Db } from "@/lib/db";
import { demoDb } from "./demo";

export type { StaffRole };

export interface AdminContext {
  demo: boolean;
  db: Db;
  user: { id: string; email: string; name: string };
  role: StaffRole;
}

export const ROLE_LABEL: Record<StaffRole, string> = { admin: "مدير", editor: "محرر", viewer: "مشاهد" };
const RANK: Record<StaffRole, number> = { viewer: 1, editor: 2, admin: 3 };
export const canEdit = (r: StaffRole) => RANK[r] >= RANK.editor;

/**
 * سياق اللوحة: عضو الفريق الحالي ودوره، وقاعدة البيانات (Postgres أو قاعدة المعاينة بالذاكرة).
 * غير المسجّل يُحوّل لصفحة الدخول، ومن لم يُدخل رمز التحقق يُحوّل لصفحته.
 */
export async function getAdminContext(): Promise<AdminContext | null> {
  if (!isDbConfigured) {
    return {
      demo: true,
      db: demoDb() as unknown as Db,
      user: { id: "demo-admin", email: "preview@qfx.local", name: "مدير المعاينة" },
      role: "admin",
    };
  }
  const s = await getStaffSession();
  if (!s) redirect("/login?next=/admin");
  if (s.pendingMfa) redirect("/mfa?next=/admin");
  if (process.env.ADMIN_REQUIRE_MFA === "true" && !s.user.totp_enabled) redirect("/staff/security?mfa=required");
  return { demo: false, db: getDb()!, user: { id: s.user.id, email: s.user.email, name: s.user.full_name || s.user.email }, role: s.user.role };
}

/** للإجراءات: يتحقق من الدور المطلوب ويرجع السياق */
export async function requireRole(min: StaffRole): Promise<AdminContext> {
  const ctx = await getAdminContext();
  if (!ctx || RANK[ctx.role] < RANK[min]) throw new Error("ليست لديك صلاحية لهذا الإجراء");
  return ctx;
}

/** قاعدة البيانات لإجراءات المدير (نفس الاتصال — الصلاحية تُفحص بالدور قبل الاستدعاء) */
export function privilegedDb(ctx: AdminContext): Db | null {
  return ctx.db;
}

/** يسجّل الإجراء في سجل النشاط */
export async function audit(ctx: AdminContext, action: string, target?: string | null, details?: unknown) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
  const { error } = await ctx.db.from("audit_log").insert({
    actor_id: ctx.user.id,
    actor_email: ctx.user.name || ctx.user.email,
    action,
    target: target ?? null,
    details: details ?? null,
    ip,
  });
  if (error) console.error("[audit]", error.message);
}
