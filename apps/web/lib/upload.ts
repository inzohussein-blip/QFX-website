"use client";

import { uploadMediaAction } from "@/app/admin/_actions/media";
import { compressImage, mediaName } from "./image-compress";
import { SMALL_WIDTH, smallKeyOf } from "./media-variants";

/**
 * يجهّز الصورة في المتصفح ثم يرفعها للـBucket عبر الخادم:
 * نسخة 1600px + نسخة 640px للبطاقات والجوال — فلا يعالج الخادم أي صورة عند العرض.
 */
export async function uploadImage(file: File): Promise<{ ok: boolean; message: string; url?: string; name?: string; size?: number }> {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return { ok: false, message: `${file.name}: الصيغة غير مدعومة` };
  const c = await compressImage(file);
  const ext = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" } as Record<string, string>)[c.type] ?? c.ext;
  // النسخة الصغيرة أولاً (إن أمكن) حتى لا يظهر رابط ".r." بلا نسخته الصغيرة
  let small: Blob | null = null;
  if (c.type === "image/webp") {
    const sm = await compressImage(file, SMALL_WIDTH, 0.78);
    if (sm.type === "image/webp") small = sm.blob;
  }
  const name = mediaName(ext, Boolean(small));
  if (small) {
    const r = await send(smallKeyOf(name), small, "image/webp");
    if (!r.ok) return r;
  }
  const r = await send(name, c.blob, c.type);
  return { ...r, size: c.blob.size + (small?.size ?? 0) };
}

function send(name: string, blob: Blob, type: string) {
  const fd = new FormData();
  fd.set("name", name);
  fd.set("file", new File([blob], name, { type }));
  return uploadMediaAction(fd);
}
