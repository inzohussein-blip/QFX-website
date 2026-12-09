"use client";

import { uploadMediaAction } from "@/app/admin/_actions/media";
import { compressImage, mediaName } from "./image-compress";

/** يضغط الصورة في المتصفح ثم يرفعها للـBucket عبر الخادم */
export async function uploadImage(file: File): Promise<{ ok: boolean; message: string; url?: string; name?: string; size?: number }> {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return { ok: false, message: `${file.name}: الصيغة غير مدعومة` };
  const c = await compressImage(file);
  const fd = new FormData();
  const ext = ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif" } as Record<string, string>)[c.type] ?? c.ext;
  const name = mediaName(ext);
  fd.set("name", name);
  fd.set("file", new File([c.blob], name, { type: c.type }));
  const r = await uploadMediaAction(fd);
  return { ...r, size: c.blob.size };
}
