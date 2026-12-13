"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/components/admin/ui";
import { TAGS } from "@/lib/cache-tags";
import { audit, requireRole } from "@/lib/admin/session";
import { CODE_RE, LINK_CHANNELS } from "@/lib/links";

export async function createLinkAction(_: ActionResult, f: FormData): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const code = String(f.get("code") ?? "").trim().toLowerCase();
  const kind = f.get("kind") === "ref" ? "ref" : "go";
  const target = String(f.get("target_url") ?? "").trim();
  const channel = String(f.get("channel") ?? "other");
  if (!CODE_RE.test(code)) return { ok: false, message: "الرمز: حروف إنجليزية صغيرة وأرقام وشرطة (2–40)" };
  if (kind === "go" && !/^https?:\/\/[^\s]+$/i.test(target)) return { ok: false, message: "الوجهة يجب أن تكون رابطاً يبدأ بـ https://" };
  if (kind === "ref" && !/^\/[^\s/][^\s]*$|^\/$/.test(target || "/")) return { ok: false, message: "وجهة الإحالة مسار داخلي يبدأ بـ / مثل /markets/xauusd" };
  const { error } = await ctx.db.from("tracked_links").insert({
    code,
    kind,
    target_url: kind === "ref" ? target || "/" : target,
    label: String(f.get("label") ?? "").trim().slice(0, 120),
    channel: channel in LINK_CHANNELS ? channel : "other",
    created_by: ctx.demo ? null : ctx.user.id,
  });
  if (error) return { ok: false, message: error.code === "23505" ? "هذا الرمز مستخدم" : error.message };
  await audit(ctx, "link.create", code);
  revalidateTag(TAGS.links, { expire: 0 });
  revalidatePath("/admin/analytics");
  return { ok: true, message: "تم إنشاء الرابط" };
}

export async function toggleLinkAction(id: string, active: boolean): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const { error } = await ctx.db.from("tracked_links").update({ active }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await audit(ctx, active ? "link.enable" : "link.disable", id.slice(0, 8));
  revalidateTag(TAGS.links, { expire: 0 });
  revalidatePath("/admin/analytics");
  return { ok: true, message: active ? "تم التفعيل" : "تم الإيقاف" };
}

export async function deleteLinkAction(id: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const { error } = await ctx.db.from("tracked_links").delete().eq("id", id);
  if (error) return { ok: false, message: error.message };
  await audit(ctx, "link.delete", id.slice(0, 8));
  revalidateTag(TAGS.links, { expire: 0 });
  revalidatePath("/admin/analytics");
  return { ok: true, message: "تم الحذف" };
}
