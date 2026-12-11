"use server";

import { revalidatePath } from "next/cache";
import { bucket, publicMediaUrl } from "@qfx/shared/storage";
import type { ActionResult } from "@/components/admin/ui";
import { siteConfig } from "@/config/site";
import { audit, requireRole } from "@/lib/admin/session";
import { smallKeyOf } from "@/lib/media-variants";

const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" };
const NAME_RE = /^[\w.-]{1,200}$/;

/** رفع صورة (بعد ضغطها في المتصفح) إلى Railway Bucket — يرجع رابطها العام */
export async function uploadMediaAction(form: FormData): Promise<ActionResult & { url?: string; name?: string }> {
  const ctx = await requireRole("editor");
  const b = bucket();
  if (ctx.demo || !b) return { ok: false, message: "الرفع يحتاج Railway Bucket (متغيرات S3_*) — غير متاح في وضع المعاينة" };
  const file = form.get("file");
  const name = String(form.get("name") ?? "");
  if (!(file instanceof File) || !TYPES[file.type]) return { ok: false, message: "الصيغة غير مدعومة" };
  if (file.size > 5 * 1024 * 1024) return { ok: false, message: "الصورة أكبر من 5MB" };
  if (!NAME_RE.test(name) || name.split(".").pop() !== TYPES[file.type]) return { ok: false, message: "اسم غير صالح" };
  try {
    await b.put(name, new Uint8Array(await file.arrayBuffer()), file.type);
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "تعذّر الرفع" };
  }
  await audit(ctx, "media.upload", name);
  revalidatePath("/admin/media");
  return { ok: true, message: "تم الرفع", url: publicMediaUrl(name, siteConfig.url), name };
}

export async function deleteMediaAction(name: string): Promise<ActionResult> {
  const ctx = await requireRole("editor");
  const b = bucket();
  if (ctx.demo || !b) return { ok: false, message: "غير متاح في وضع المعاينة" };
  if (!NAME_RE.test(name)) return { ok: false, message: "اسم غير صالح" };
  try {
    await b.remove(name);
    const sm = smallKeyOf(name);
    if (sm !== name) await b.remove(sm).catch(() => {});
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "تعذّر الحذف" };
  }
  await audit(ctx, "media.delete", name);
  revalidatePath("/admin/media");
  return { ok: true, message: "تم الحذف" };
}
