"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { audit, requireRole } from "@/lib/admin/session";

const STATUSES = ["new", "contacted", "registered", "verified", "funded", "rejected"];

export async function updateLeadAction(id: string, patch: { status?: string; notes?: string }): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  if (patch.status && !STATUSES.includes(patch.status)) return { ok: false, message: "حالة غير صالحة" };
  const clean: Record<string, unknown> = {};
  if (patch.status) clean.status = patch.status;
  if (patch.notes !== undefined) clean.notes = patch.notes.trim().slice(0, 2000) || null;
  const { error } = await ctx.db.from("leads").update(clean).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await audit(ctx, "lead.update", id.slice(0, 8), clean);
  revalidatePath("/admin/crm");
  return { ok: true, message: "تم الحفظ" };
}

/** تفعيل الخطة يدوياً: paid لمدة أشهر (0 = بدون انتهاء) أو إرجاعها مجانية */
export async function setPlanAction(id: string, plan: "free" | "paid", months: number): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  if (plan !== "free" && plan !== "paid") return { ok: false, message: "خطة غير صالحة" };
  const m = Math.max(0, Math.min(36, Math.floor(months)));
  // التجديد يُضاف فوق المدة المتبقية (لا يضيع على العميل ما دفعه)
  const { data: cur } = await ctx.db.from("leads").select("plan, paid_until").eq("id", id).maybeSingle();
  const curEnd = cur?.plan === "paid" && cur.paid_until ? new Date(cur.paid_until).getTime() : 0;
  const base = Math.max(Date.now(), curEnd);
  const paid_until = plan === "paid" && m ? new Date(base + m * 30 * 86400_000).toISOString() : null;
  const { data, error } = await ctx.db.from("leads").update({ plan, paid_until, paid_reminded_at: null }).eq("id", id).select("public_id");
  if (error) return { ok: false, message: error.message };
  if (!data?.length) return { ok: false, message: "العميل غير موجود" };
  await audit(ctx, "client.plan", data[0].public_id, { plan, months: m });
  revalidatePath("/admin/crm");
  const until = paid_until ? new Intl.DateTimeFormat("ar-u-nu-latn", { dateStyle: "medium" }).format(new Date(paid_until)) : "";
  return { ok: true, message: plan === "paid" ? (m ? `${curEnd > Date.now() ? "جُدّد" : "فُعّل"} الاشتراك المميز حتى ${until}` : "فُعّلت الخطة المميزة بدون انتهاء") : "أُرجع للخطة المجانية" };
}

/** رابط دخول لمرة واحدة (24 ساعة) — للعميل الذي فقد جهازه ولا يصله البريد */
export async function loginLinkAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  if (ctx.demo) return { ok: false, message: "غير متاح في وضع المعاينة" };
  const { randomToken, sha256 } = await import("@/lib/auth/crypto");
  const { siteConfig } = await import("@/config/site");
  const t = randomToken(24);
  const { data, error } = await ctx.db
    .from("leads")
    .update({ recovery_hash: sha256(`link:${t}`), recovery_expires: new Date(Date.now() + 86400_000).toISOString(), recovery_tries: 0 })
    .eq("id", id)
    .select("public_id");
  if (error || !data?.length) return { ok: false, message: error?.message ?? "العميل غير موجود" };
  await audit(ctx, "client.login_link", data[0].public_id);
  return { ok: true, message: `${siteConfig.url}/claim?t=${t}` };
}

/** فصل كل أجهزة العميل (عند الاشتباه أو بطلبه) */
export async function revokeDevicesAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const { error } = await ctx.db.from("client_devices").delete().eq("client_id", id);
  if (error) return { ok: false, message: error.message };
  await ctx.db.from("push_subscriptions").delete().eq("client_id", id);
  await audit(ctx, "client.revoke", id.slice(0, 8));
  revalidatePath("/admin/crm");
  return { ok: true, message: "فُصلت كل الأجهزة" };
}
