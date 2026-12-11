"use client";

/**
 * يصغّر الصورة في المتصفح قبل الرفع (أقصى عرض 1600px بصيغة WebP).
 * صورة هاتف 4MB تصبح ~150–300KB: توفير كبير في مساحة التخزين (Railway Bucket)
 * وفي حجم النقل الشهري (5GB) وسرعة الموقع. GIF تُرفع كما هي للحفاظ على الحركة.
 */
export async function compressImage(file: File, maxW = 1600, quality = 0.82): Promise<{ blob: Blob; ext: string; type: string }> {
  if (file.type === "image/gif" || typeof createImageBitmap === "undefined") return { blob: file, ext: file.name.split(".").pop() || "img", type: file.type };
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxW / bmp.width);
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", quality));
    if (blob && blob.size < file.size) return { blob, ext: "webp", type: "image/webp" };
  } catch {}
  return { blob: file, ext: file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg", type: file.type };
}

/** اسم ملف فريد؛ WebP الجديدة تأخذ ".r.webp" لأنها تُرفع مع نسخة صغيرة */
export const mediaName = (ext: string, responsive = false) =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}${responsive ? ".r" : ""}.${ext}`;
